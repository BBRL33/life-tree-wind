#pragma once
#include "Arduino.h"
// A servo that reports where it is told to go.
struct Servo { int pin = -1; void setPeriodHertz(int) {} void attach(int p, int, int) { pin = p; } void write(int deg) { std::printf("W %u %d %d\n", bench_ms, pin, deg); } };
