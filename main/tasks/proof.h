#ifndef PROOF_H_
#define PROOF_H_

#include <stdint.h>
#include "mining.h"
#include "stratum_api.h"
#include "cJSON.h"

// Raw material for the ExtraBoard "Coinbase" and "Best share proof" cards.
// The firmware only keeps the inputs; the browser recomputes every SHA-256.

// Remember the current block template (called for each generated job; cheap when unchanged).
void proof_note_template(const mining_notify *notification, const char *extranonce1, int extranonce2_len);

// Capture everything needed to re-verify a new session-best share.
void proof_capture(const bm_job *job, uint32_t rolled_version, uint32_t nonce, double diff, uint32_t version_bits);

// Build the JSON document served by GET /api/system/proof (caller frees).
cJSON *proof_to_json(void);

#endif
