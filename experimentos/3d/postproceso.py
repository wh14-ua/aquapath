#!/usr/bin/env python3
"""PoC AquaPath Scan 3D: lee un modelo COLMAP disperso (y opcionalmente una nube densa .ply),
calcula métricas, exporta PLY/GLB (<= N puntos) y genera vistas previas PNG (planta y perspectiva).

Uso: python postproceso.py <modelo_sparse_dir> <dir_salida> [--densa nube.ply] [--max-puntos 300000]
"""
import argparse
import json
import os

import matplotlib
import numpy as np
import pycolmap
import trimesh

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def pose(img):
    cfw = img.cam_from_world() if callable(img.cam_from_world) else img.cam_from_world
    R = np.asarray(cfw.rotation.matrix())
    t = np.asarray(cfw.translation)
    return R, t, -R.T @ t  # centro óptico en coordenadas del mundo


def alineacion(Rs, centros):
    """Rotación que lleva la dirección de avance a +X y el 'arriba' de las cámaras a +Z.
    El 'arriba' se ortogonaliza respecto a la trayectoria (supone calle sin gran pendiente): así se
    elimina el cabeceo de la cámara (mira hacia abajo/atrás desde la luna del autobús)."""
    up = -np.mean([R[1, :] for R in Rs], axis=0)  # eje -y de la cámara (arriba en la imagen)
    c = centros - centros.mean(0)
    d = np.linalg.svd(c, full_matrices=False)[2][0]  # dirección principal de la trayectoria
    d /= np.linalg.norm(d)
    up = up - d * (up @ d)
    up /= np.linalg.norm(up)
    y = np.cross(up, d)
    return np.stack([d, y, up])  # filas = nuevos ejes X, Y, Z


def corredor(P, cams, radio):
    """Puntos a menos de `radio` (horizontal) de alguna cámara: la calle, no el fondo lejano."""
    from scipy.spatial import cKDTree
    dist, _ = cKDTree(cams[:, :2]).query(P[:, :2])
    return dist < radio


def recorte(p, lo=1.0, hi=99.0):
    a, b = np.percentile(p, lo, axis=0), np.percentile(p, hi, axis=0)
    return np.all((p >= a) & (p <= b), axis=1)


def render_perspectiva(P, C, cams, ruta, titulo, ancho=1400, alto=800):
    """Render 'splat' con z-buffer desde una cámara virtual elevada (vista tipo dron oblicua)."""
    L = np.ptp(cams[:, 0])
    # las cámaras miran hacia -X (atrás del autobús): vista elevada "de dron" mirando calle abajo
    objetivo = np.array([cams[:, 0].mean() - 0.2 * L, 0.0, np.percentile(P[:, 2], 20)])
    ojo = np.array([cams[:, 0].max() + 0.1 * L, -0.3 * L, 0.45 * L])
    f = objetivo - ojo
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    Rv = np.stack([r, -u, f])
    X = (np.vstack([P, cams]) - ojo) @ Rv.T
    col = np.vstack([C, np.tile([1.0, 0, 0], (len(cams), 1))])
    ok = X[:, 2] > 1e-3
    X, col = X[ok], col[ok]
    foc = 0.9 * ancho
    uu = (foc * X[:, 0] / X[:, 2] + ancho / 2).astype(int)
    vv = (foc * X[:, 1] / X[:, 2] + alto / 2).astype(int)
    img = np.ones((alto, ancho, 3))
    zb = np.full((alto, ancho), np.inf)
    rad = 1 if len(P) > 50000 else 2
    orden = np.argsort(-X[:, 2])  # del más lejano al más cercano
    for du in range(-rad + 1, rad):
        for dv in range(-rad + 1, rad):
            a, b = uu[orden] + du, vv[orden] + dv
            m = (a >= 0) & (a < ancho) & (b >= 0) & (b < alto)
            zz = X[orden, 2][m]
            aa, bb, cc = a[m], b[m], col[orden][m]
            img[bb, aa] = cc  # el último escrito (más cercano) gana
            zb[bb, aa] = np.minimum(zb[bb, aa], zz)
    fig, ax = plt.subplots(figsize=(ancho / 100, alto / 100), dpi=100)
    ax.imshow(img)
    ax.set_axis_off()
    ax.set_title(titulo, fontsize=10)
    fig.tight_layout()
    fig.savefig(ruta)
    plt.close(fig)


def vistas(P, C, cams, titulo, ruta_planta, ruta_persp):
    n = len(P)
    s = 0.5 if n > 50000 else 2.0
    fig, ax = plt.subplots(figsize=(12, 5), dpi=110)
    ax.scatter(P[:, 0], P[:, 1], c=C, s=s, linewidths=0)
    ax.plot(cams[:, 0], cams[:, 1], "r.-", lw=1, ms=4, label="cámaras (trayectoria del autobús)")
    ax.set_aspect("equal")
    ax.set_title(f"{titulo} — planta ({n:,} puntos; unidades SfM arbitrarias, SIN escala métrica)", fontsize=10)
    ax.set_xlabel("X (dirección de la calle)")
    ax.set_ylabel("Y")
    ax.legend(loc="upper right", fontsize=8)
    fig.tight_layout()
    fig.savefig(ruta_planta)
    plt.close(fig)
    render_perspectiva(P, C, cams, ruta_persp, f"{titulo} — perspectiva oblicua (cámara virtual; rojo = cámaras)")


def mapa_alturas(P, cams, ruta, celda):
    """2.5D: rejilla en planta con la altura máxima por celda (bordillos, vallas, balizas)."""
    x0, y0 = P[:, 0].min(), P[:, 1].min()
    ix = ((P[:, 0] - x0) / celda).astype(int)
    iy = ((P[:, 1] - y0) / celda).astype(int)
    H = np.full((iy.max() + 1, ix.max() + 1), np.nan)
    z = P[:, 2] - np.percentile(P[:, 2], 5)
    orden = np.argsort(z)
    H[iy[orden], ix[orden]] = z[orden]  # se queda la más alta
    fig, ax = plt.subplots(figsize=(12, 5), dpi=110)
    im = ax.imshow(H, origin="lower", cmap="viridis", extent=(x0, x0 + H.shape[1] * celda, y0, y0 + H.shape[0] * celda),
                   vmin=0, vmax=np.nanpercentile(H, 97), interpolation="nearest")
    ax.plot(cams[:, 0], cams[:, 1], "r.-", lw=1, ms=3)
    fig.colorbar(im, ax=ax, shrink=0.8, label="altura sobre el suelo (unidades SfM)")
    ax.set_title("Mapa 2.5D de alturas (máximo por celda) — nube densa", fontsize=10)
    ax.set_aspect("equal")
    fig.tight_layout()
    fig.savefig(ruta)
    plt.close(fig)


def exportar(P, C, cams, base, max_puntos, rng):
    if len(P) > max_puntos:
        idx = rng.choice(len(P), max_puntos, replace=False)
        P, C = P[idx], C[idx]
    col = np.hstack([(C * 255).astype(np.uint8), np.full((len(C), 1), 255, np.uint8)])
    trimesh.PointCloud(P, colors=col).export(base + ".ply")
    escena = trimesh.Scene()
    escena.add_geometry(trimesh.PointCloud(P, colors=col), node_name="nube")
    rojo = np.tile([255, 0, 0, 255], (len(cams), 1)).astype(np.uint8)
    escena.add_geometry(trimesh.PointCloud(cams, colors=rojo), node_name="camaras")
    escena.export(base + ".glb")
    return len(P)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("modelo")
    ap.add_argument("salida")
    ap.add_argument("--densa", default=None)
    ap.add_argument("--max-puntos", type=int, default=300_000)
    a = ap.parse_args()
    os.makedirs(a.salida, exist_ok=True)
    rng = np.random.default_rng(0)

    rec = pycolmap.Reconstruction(a.modelo)
    imgs = sorted(rec.images.values(), key=lambda im: im.name)
    Rs, centros = [], []
    for im in imgs:
        R, _, c = pose(im)
        Rs.append(R)
        centros.append(c)
    centros = np.array(centros)
    A = alineacion(Rs, centros)
    o = centros.mean(0)
    cams = (centros - o) @ A.T

    pts = list(rec.points3D.values())
    P = np.array([p.xyz for p in pts])
    C = np.array([p.color for p in pts]) / 255.0
    err = np.array([p.error for p in pts])
    tl = np.array([p.track.length() for p in pts])
    Pa = (P - o) @ A.T
    L = float(np.sum(np.linalg.norm(np.diff(cams, axis=0), axis=1)))
    m = recorte(Pa) & corredor(Pa, cams, 0.25 * L)

    cam_ids = {im.camera_id for im in imgs}
    cam = rec.cameras[next(iter(cam_ids))]
    metr = {
        "imagenes_en_modelo": len(imgs),
        "puntos_3d_dispersos": len(pts),
        "error_reproyeccion_medio_px": float(rec.compute_mean_reprojection_error()),
        "longitud_media_track": float(tl.mean()),
        "error_reproyeccion_mediana_px": float(np.median(err)),
        "camara_estimada": f"{cam.model.name} {cam.width}x{cam.height} params={np.round(cam.params, 4).tolist()}",
        "longitud_trayectoria_unidades_sfm": L,
        "escala_metrica": False,
    }
    vistas(Pa[m], C[m], cams, "Nube dispersa (COLMAP SfM)",
           os.path.join(a.salida, "preview_dispersa_planta.png"),
           os.path.join(a.salida, "preview_dispersa_perspectiva.png"))
    metr["puntos_exportados_dispersa"] = exportar(Pa[m], C[m], cams, os.path.join(a.salida, "nube_dispersa"),
                                                  a.max_puntos, rng)

    if a.densa:
        d = trimesh.load(a.densa)
        Pd = np.asarray(d.vertices)
        Cd = np.asarray(d.colors)[:, :3] / 255.0 if getattr(d, "colors", None) is not None and len(d.colors) else np.full((len(Pd), 3), 0.5)
        Pda = (Pd - o) @ A.T
        md = recorte(Pda, 0.5, 99.5) & corredor(Pda, cams, 0.25 * L)
        metr["puntos_densos_totales"] = int(len(Pd))
        sel = np.flatnonzero(md)
        if len(sel) > a.max_puntos:
            sel = rng.choice(sel, a.max_puntos, replace=False)
        vistas(Pda[sel], Cd[sel], cams, "Nube densa (OpenMVS, CPU)",
               os.path.join(a.salida, "preview_densa_planta.png"),
               os.path.join(a.salida, "preview_densa_perspectiva.png"))
        mapa_alturas(Pda[sel], cams, os.path.join(a.salida, "preview_densa_alturas_2_5d.png"), celda=L / 600)
        metr["puntos_exportados_densa"] = exportar(Pda[sel], Cd[sel], cams, os.path.join(a.salida, "nube_densa"),
                                                   a.max_puntos, rng)

    with open(os.path.join(a.salida, "metricas.json"), "w") as f:
        json.dump(metr, f, indent=2, ensure_ascii=False)
    print(json.dumps(metr, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
