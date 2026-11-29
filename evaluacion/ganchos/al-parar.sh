#!/usr/bin/env bash
# Gancho «Stop» de Claude Code (.claude/settings.json): al acabar cada turno comprueba tipos y pruebas de app/ (≈10 s).
# Bien: no imprime nada. Mal: resumen corto por stderr y código 2, para que Claude lo vea y lo corrija.
# Si Claude ya sigue trabajando por culpa de este gancho (stop_hook_active), no vuelve a bloquear: avisa con código 1.
set -u
raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
entrada="$(cat 2>/dev/null || true)"
[ -d "$raiz/app/node_modules" ] || exit 0

limite=""
command -v timeout >/dev/null 2>&1 && limite="timeout 100"
salida="$(cd "$raiz/app" && $limite npm run --silent comprobar 2>&1)" && exit 0

limpia="$(printf '%s\n' "$salida" | sed 's/\x1b\[[0-9;]*[A-Za-z]//g')"
resumen="$(printf '%s\n' "$limpia" | grep -E 'error TS|FAIL|AssertionError|Expected|Received|Test Files|Tests +[0-9]|Error:' | head -n 12)"
[ -n "$resumen" ] || resumen="$(printf '%s\n' "$limpia" | tail -n 12)"
printf 'npm run comprobar ha fallado en app/ (tipos o pruebas):\n%s\n' "$resumen" >&2
if printf '%s' "$entrada" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then exit 1; fi
exit 2
