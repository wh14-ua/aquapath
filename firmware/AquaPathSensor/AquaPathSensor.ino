#include <Arduino.h>
#include <HTTPClient.h>
#include <VL53L1X.h>
#include <WiFi.h>
#include <Wire.h>

#if __has_include("secrets.h")
#include "secrets.h"
#else
constexpr char WIFI_SSID[] = "";
constexpr char WIFI_PASSWORD[] = "";
constexpr char SERVER_IPV4[] = "";
constexpr uint16_t SERVER_PORT = 0;
constexpr char SENSOR_ID[] = "";
constexpr char SENSOR_KEY[] = "";
constexpr int I2C_SDA_GPIO = 21;
constexpr int I2C_SCL_GPIO = 22;
#endif

namespace {
constexpr uint32_t kReadingIntervalMs = 1000;
constexpr uint32_t kAssociationTimeoutMs = 10000;
constexpr uint32_t kFirstRetryMs = 2000;
constexpr uint32_t kMaxRetryMs = 30000;
constexpr uint32_t kSensorRetryMs = 5000;
constexpr uint32_t kSensorStallMs = 3000;
constexpr uint16_t kHttpTimeoutMs = 400;

VL53L1X sensor;
String endpoint;
bool configured = false;
bool connecting = false;
bool wasConnected = false;
bool busReady = false;
bool sensorReady = false;
uint32_t connectionStarted = 0;
uint32_t retryStarted = 0;
uint32_t retryDelay = 0;
uint32_t nextBackoff = kFirstRetryMs;
uint32_t lastAttempt = 0;
uint32_t lastSensorInit = 0;
uint32_t lastSensorData = 0;
int lastHttpStatus = 0;

bool privateAddress(const IPAddress& ip) {
  return ip[0] == 10 ||
         (ip[0] == 172 && ip[1] >= 16 && ip[1] <= 31) ||
         (ip[0] == 192 && ip[1] == 168);
}

// Igual que el servidor (servidor/sensores.ts): minúsculas, cifras y guiones, de 1 a 40 caracteres (IT-12, C-02).
bool validIdentifier(const char* id) {
  size_t length = 0;
  for (const char* ch = id; *ch; ++ch) {
    const bool lower = *ch >= 'a' && *ch <= 'z';
    const bool digit = *ch >= '0' && *ch <= '9';
    if ((!lower && !digit && *ch != '-') || ++length > 40) {
      return false;
    }
  }
  return length > 0;
}

void maintainWifi(uint32_t now) {
  if (WiFi.status() == WL_CONNECTED) {
    if (!wasConnected) {
      Serial.println("Wi-Fi conectado.");
    }
    wasConnected = true;
    connecting = false;
    retryDelay = 0;
    nextBackoff = kFirstRetryMs;
    return;
  }

  if (wasConnected) {
    Serial.println("Wi-Fi desconectado.");
    wasConnected = false;
    retryStarted = now;
    retryDelay = kFirstRetryMs;
  }

  if (connecting) {
    if (now - connectionStarted >= kAssociationTimeoutMs) {
      WiFi.disconnect(false, false);
      connecting = false;
      retryStarted = now;
      retryDelay = nextBackoff;
      nextBackoff = min(nextBackoff * 2, kMaxRetryMs);
      Serial.println("Wi-Fi: se agotó el intento de conexión.");
    }
    return;
  }

  if (now - retryStarted >= retryDelay) {
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    connectionStarted = now;
    connecting = true;
  }
}

uint16_t readMillimeters(uint32_t now) {
  if (!sensorReady) {
    if (now - lastSensorInit < kSensorRetryMs) {
      return 0;
    }
    lastSensorInit = now;
    if (!busReady) {
      busReady = Wire.begin(I2C_SDA_GPIO, I2C_SCL_GPIO, 100000);
      if (!busReady) {
        return 0;
      }
      Wire.setTimeOut(50);
      sensor.setTimeout(150);
    }
    sensorReady = sensor.init() &&
                  sensor.setDistanceMode(VL53L1X::Long) &&
                  sensor.setMeasurementTimingBudget(50000);
    if (!sensorReady) {
      return 0;
    }
    sensor.startContinuous(100);
    lastSensorData = now;
    return 0;
  }

  if (!sensor.dataReady() || sensor.last_status != 0) {
    if (now - lastSensorData >= kSensorStallMs) {
      sensorReady = false;
    }
    return 0;
  }

  const uint16_t millimeters = sensor.read(false);
  const bool i2cOk = sensor.last_status == 0;
  if (i2cOk) {
    lastSensorData = now;
  }
  const bool valid = i2cOk &&
                     sensor.ranging_data.range_status == VL53L1X::RangeValid &&
                     millimeters >= 40 && millimeters <= 4000;
  return valid ? millimeters : 0;
}

void postReading(uint16_t millimeters) {
  WiFiClient connection;
  HTTPClient http;
  if (!http.begin(connection, endpoint)) {
    return;
  }

  http.setReuse(false);
  http.setConnectTimeout(kHttpTimeoutMs);
  http.setTimeout(kHttpTimeoutMs);
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Sensor-Clave", SENSOR_KEY);
  char json[32] = "{\"cm\":null}";
  if (millimeters != 0) {
    snprintf(json, sizeof(json), "{\"cm\":%u.%u}",
             static_cast<unsigned>(millimeters / 10),
             static_cast<unsigned>(millimeters % 10));
  }
  const int status = http.POST(String(json));
  http.end();

  if (status != lastHttpStatus) {
    Serial.printf("Resultado del envío: %d\n", status);
    lastHttpStatus = status;
  }
}
}  // namespace

void setup() {
  Serial.begin(115200);
  IPAddress ip;
  configured = WIFI_SSID[0] != '\0' && SENSOR_KEY[0] != '\0' &&
               validIdentifier(SENSOR_ID) && SERVER_PORT > 0 &&
               ip.fromString(SERVER_IPV4) && privateAddress(ip);
  if (!configured) {
    Serial.println("Completa secrets.h con la configuración del banco de pruebas.");
    return;
  }

  endpoint = "http://" + ip.toString() + ":" + String(SERVER_PORT) +
             "/api/sensores/" + SENSOR_ID + "/lectura";
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);
  lastSensorInit = millis() - kSensorRetryMs;
}

void loop() {
  if (!configured) {
    delay(1000);
    return;
  }

  const uint32_t now = millis();
  maintainWifi(now);
  if (now - lastAttempt >= kReadingIntervalMs) {
    lastAttempt = now;
    const uint16_t millimeters = readMillimeters(now);
    if (wasConnected) {
      postReading(millimeters);
    }
  }
  delay(10);
}
