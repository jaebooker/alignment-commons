# November calibration preservation

AI-written by Codex on 2026-12-25. These are five calibration studies performed on 2026-11-11 across three saved bundles, not new experiments or confirmation. Frozen protocols, findings and summaries are copied byte-for-byte from the original local artifacts. The five original candidate rules remain in the matrix; their result stays `not_assessed` because no confirmatory test was run.

- `rare_token_batch`: 32 fits; negative rare and frequent recovery differences in both compositions.
- `binary_background`: 108 fits; the parameter-matched primary interaction did not reach +0.10.
- `local_three_pilots`: 168 fits; no full positive candidate supported. Correlated-feature recovery missed its target, signed coding traded off positive-only recovery, and nested coding failed the k=8 recovery/reconstruction boundary.

All frozen feasibility gates passed. This establishes pilot feasibility, not convergence, general method failure, replication, or a safety result. No confidence bounds, confirmation power recommendation, new seeds or post-result tuning are introduced here. Full scope and matching limitations are retained in each FINDINGS.md and PROTOCOL.md.

The companion Synthcore branch `codex/preserve-november-calibrations` retains source code, records, small decoder checkpoints and per-file SHA-256/size manifests. Large input dumps remain at the original local paths identified by those manifests. The existing analyses were rerun in the fresh copied tree with those inputs temporarily hydrated, reproducing all saved summaries exactly; independent NumPy checks covered 108 binary and 168 three-pilot decoders and reconstructions. The rare-token bundle has no retained decoders, so a new decoder-based audit cannot run from saved artifacts.

Only the current matrix is updated. Historical planning snapshots, catalogue bytes, verdicts and direction signals are unchanged. The five calibrated proposals appear in the started/calibration filter without a success badge; the remaining unrun draft count falls from 90 to 85. No deployment has occurred. Evidence links are local so they remain usable before a companion branch is published.
