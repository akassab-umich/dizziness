# December 2 workshop point changes

These are manual workshop overrides to the November 24 model, not a retraining result. Questions and answer wording are unchanged. The notes specified directions but mostly no exact numbers; the values below are explicit implementation choices.

| Class                        | Question | Answer                                      |      Before | Now |
| ---------------------------- | -------- | ------------------------------------------- | ----------: | --: |
| Cardiovascular / Orthostatic | 259367   | Only 1 episode                              | No rule (0) |   0 |
| Cardiovascular / Orthostatic | 259367   | 2-4 episodes                                | No rule (0) |   5 |
| Cardiovascular / Orthostatic | 259367   | 5-9 episodes                                | No rule (0) |   8 |
| Cardiovascular / Orthostatic | 259367   | 10 or more episodes                         | No rule (0) |  10 |
| Cardiovascular / Orthostatic | 259369   | Seconds                                     |           5 |  -5 |
| BPPV                         | 259369   | Minutes                                     |           8 |   4 |
| BPPV                         | 259369   | Days                                        | No rule (0) |  -7 |
| BPPV                         | 259369   | Days and can last continuously for weeks    | No rule (0) |  -7 |
| Third Window                 | 259369   | Seconds                                     |          30 |   0 |
| Migraine                     | 259369   | Minutes                                     | No rule (0) |   0 |
| Schwannoma Hypofunction      | 259369   | Hours                                       | No rule (0) |   5 |
| Schwannoma Hypofunction      | 259369   | Days                                        | No rule (0) |   5 |
| Schwannoma Hypofunction      | 259369   | Days and can last continuously for weeks    | No rule (0) |   5 |
| PPPD                         | 259372   | car rides                                   |           2 |   6 |
| PPPD                         | 259372   | reading                                     |           2 |   6 |
| PPPD                         | 259372   | windshield wipers                           |           2 |   6 |
| PPPD                         | 259372   | supermarket aisles, malls, or tunnels       |           2 |   6 |
| PPPD                         | 259372   | restaurants or movie theaters               |           3 |   6 |
| PPPD                         | 259372   | turning your head while walking             |           3 |   6 |
| PPPD                         | 259372   | large crowds/social gatherings              |           1 |   6 |
| PPPD                         | 259372   | watching TV                                 |           1 |   6 |
| PPPD                         | 259372   | walking on carpeting with a complex pattern |           2 |   6 |
| PPPD                         | 259372   | working on the computer                     |           2 |   6 |
| PPPD                         | 259372   | traffic                                     |           1 |   6 |
| PPPD                         | 259372   | movement of things around you               |           2 |   6 |
| PPPD                         | 259372   | your own movement                           |           2 |   6 |
| Anxiety without PPPD         | 259372   | supermarket aisles, malls, or tunnels       | No rule (0) |  -8 |
| Bilateral                    | 259361   | Sudden                                      |         -10 | -15 |

## Interpretation

- More episodes: cardiovascular lifetime episode points are 0, 5, 8 and 10, in order.
- Migraine minutes: neutral, because the note says they should not support migraine and does not explicitly request a penalty.
- Seconds only for BPPV: cardiovascular seconds change from +5 to -5; Third Window seconds change from +30 to 0. Migraine retains its existing seconds penalty. This interpretation intentionally affects Third Window and should be reviewed if the note referred only to the cardiovascular/BPPV comparison.
- BPPV minutes: exactly half the existing +8 seconds rule. Hours and all longer durations receive -7 each.
- PPPD: the thirteen existing visual/motion/activity links become +6 each. Stress remains +3. Other unrelated activity options stay unchanged.
- Anxiety: supermarket/mall/tunnel provocation becomes -8. Other visual/motion options remain neutral for anxiety. The score remains an additive research score; this penalty does not establish that anxiety and PPPD are clinically exclusive.
- Schwannoma: hours, days, and prolonged days/weeks each add +5. Short durations remain neutral.
- Bilateral sudden onset changes from -10 to -15.
- Multiple selected answers still add individually, including contradictory duration choices. No new checkbox budget or scoring engine change is introduced.
- Scores remain raw points, not probabilities or proven clinical thresholds. The anxiety positive-score maximum remains 30; these notes do not fix the shared 50-point threshold problem.

## Reversal and audit

The local pre-update model is archived outside Git. `notesUpdate` retains the exact previous rules for changed links and a baseline rules hash. The checker verifies all untouched rules. Changing the current model does not overwrite the source patient JSONs or reviewer submissions.
