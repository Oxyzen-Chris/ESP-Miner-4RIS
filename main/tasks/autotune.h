#ifndef AUTOTUNE_H_
#define AUTOTUNE_H_

#include <stdbool.h>
#include <stdint.h>

typedef struct GlobalState GlobalState;

typedef enum {
    AUTOTUNE_OFF = 0,
    AUTOTUNE_SETTLING,   // waiting for hashrate/errors to stabilise after a change
    AUTOTUNE_MEASURING,  // averaging a measurement window
    AUTOTUNE_HOLD,       // best stable point found, monitoring only
    AUTOTUNE_FAULT,      // unstable even at the lowest bounds, values frozen
} autotune_state_t;

/*
 * Bounded frequency/voltage tuner. Called from the power management loop.
 * When autotune is enabled in NVS ("autotune"), it overrides the target
 * voltage/frequency (the NVS values act as the starting point and as the
 * persisted last-known-good). Returns true if the targets were overridden.
 */
bool autotune_update(GlobalState * GLOBAL_STATE, bool mining_active, uint16_t * voltage_mv, float * frequency_mhz);

#endif
