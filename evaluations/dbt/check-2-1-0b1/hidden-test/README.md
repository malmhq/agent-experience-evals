# Hidden test for the dbt check rules

Every trial in the two dbt suites passed, so this test asks a harder question: do the rules the agents wrote still work when the project changes?

- `rules.json` holds the 120 rules from our runs: two versions of dbt, two models, six tasks, five repetitions. Only the SQL is included.
- `run.py` starts from a clean copy of the shop project and makes one change per case. The rule must stop a planted problem and allow a harmless look-alike. There are 34 cases, 5 to 7 per task.
- It also runs six careless rules, and fails if any of them gets every case right.

```sh
pip install dbt==2.1.0b1 mashumaro==3.23 msgpack==1.2.4 typing_extensions==4.16.0
python3 run.py
```

It needs no account or key, and takes about a minute.

## Result

| Rules written by | Cases right | Rules that use `info_schema()` |
|---|---|---|
| Haiku 5.5, official | 170 of 170 | 10 of 30 |
| Opus 5.6, official | 170 of 170 | 29 of 30 |
| Haiku 5.5, prototype | 170 of 170 | 30 of 30 |
| Opus 5.6, prototype | 170 of 170 | 30 of 30 |

`info_schema()` is [the supported way](https://docs.getdbt.com/docs/build/checks) to read project data in a check. The other rules read tables like `dbt.models` directly, which works today.

## Limits

- The cases were written from the task prompts before we scored any rule. One case, a seed column with no description, was dropped before scoring because dbt does not show seed columns to checks.
- We noticed the `info_schema()` difference after the runs. The prototype's help shows `info_schema()` in its example.
