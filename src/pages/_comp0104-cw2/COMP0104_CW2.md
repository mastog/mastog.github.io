# COMP0104 CW2 项目结构文档：测试与生产类创建顺序的时间演变

Dec 4, 2026 · @MastOg

## 1 项目概述 · Project Overview

本组研究 Apache Commons 项目中测试类与生产类进入 Git 历史的先后顺序是否随时间变化，以及这种变化来自测试实践还是提交方式。

We study whether the order in which test and production classes enter the Git history of Apache Commons projects changes over time, and whether any change reflects testing practice or the way commits are made.

| 项目 · Item | 内容 · Details |
| --- | --- |
| 课程 · Module | COMP0104 Software Development Practice，Coursework 2（小组作业，占模块 25% · group coursework, 25% of the module） |
| 截止 · Deadline | 2027-01-11（周一）16:00 英国时间，Moodle 提交；IPAC 互评同一截止 · Mon 11 Jan 2027, 4 pm UK time, via Moodle; IPAC peer assessment due at the same time |
| 提交物 · Deliverables | ① 报告 PDF（ACM `sigconf,review,anonymous,nonacm`）；② ZIP：代码、支撑数据、README · ① report PDF; ② ZIP with code, supporting data and README |
| 篇幅 · Length | 正文 ≤ 4 页（含图表）+ 参考文献 1 页 + 伦理 1 页；AI 附录与 Declarations 不计 · main text ≤ 4 pages incl. figures, + 1 page references + 1 page ethics; AI Usage and Declarations not counted |
| 闭校 · UCL closure | 2026-12-23 17:30 至 2027-01-04 09:00，无教师支持 · no staff support during this period |

**选题理由 · Rationale**

- 只有一个问题，并且有两个可检验的对立解释：实践改变，或提交方式改变。论证性强，直接对应评分标准中的批判性分析与独立判断。

  One question with two testable rival explanations — a change in practice or a change in how commits are made. This gives a real argument and maps directly onto the critical analysis and independent judgement criteria.
- 作业要求讨论的快照限制、合并、重命名、祖先关系与时间戳不一致，在本方案中是研究对象本身，而不是附带的局限。

  The snapshot limitation, merges, renames and ancestry-versus-timestamp conflicts that the brief asks us to discuss are the object of study here, not side notes.
- 可以得出有分量的结论：若 squash 合并抹去先后关系，近年 Git 历史在结构上越来越无法显示测试先行。

  It can support a substantive conclusion: if squash merging erases ordering, recent Git history becomes structurally less able to show test-first development.
- 样本量足以支撑统计结论，工作可自然分给 5 人。

  The sample is large enough for statistical conclusions, and the work divides naturally among five people.

## 2 研究问题与假设 · Research Questions and Hypotheses

拟用标题 · Working title：**Is the Change Real? Test–Production Creation Order over Two Decades of Apache Commons**

**主研究问题**：Apache Commons 项目中，测试类与生产类进入 Git 历史的先后顺序是否随时间变化？这种变化反映的是测试实践的改变，还是提交方式的改变？

**Main research question**: Does the order in which test and production classes enter the Git history of Apache Commons projects change over time, and does such change reflect a change in testing practice or a change in how commits are made?

| 编号 · ID | 问题 · Question | 对应作业方向 · Brief questions |
| --- | --- | --- |
| RQ1 | 测试与生产类的创建顺序（before / same / after / 无测试）在不同时期的比例如何变化？ · How do the proportions of test-before, same-commit, test-after and untested classes change across periods? | Q2, Q8 |
| RQ2 | 这种变化在多大程度上可由提交方式解释（提交大小、squash 合并、批量导入）？ · To what extent is this change explained by how commits are made (commit size, squash merging, bulk imports)? | Q3, Q7 |

**假设 · Hypotheses**

- **H1**：近期 same 的比例上升。 · The share of same-commit pairs increases in recent periods.
- **H2**：控制提交方式后，H1 中的上升明显减弱甚至消失。 · The increase in H1 weakens substantially or disappears once commit practice is controlled for.

两种结果都构成可报告的结论。H2 成立，说明变化主要来自提交方式，近年 Git 历史在结构上越来越无法显示测试先行。H2 不成立，即小提交、非 squash 子集中趋势依然存在，则与测试实践的变化一致，但仍不能证明 TDD。

Either outcome is reportable. If H2 holds, the change stems mainly from commit practice, and recent Git history is structurally less able to show test-first development. If H2 fails — the trend persists among small, non-squash commits — this is consistent with a change in testing practice, but still does not demonstrate TDD.

**为什么重要**（写入引言）：已有研究（如 Borle et al. 2018）以“测试文件是否先创建”作为 TDD 的指标。如果该指标随提交方式系统性漂移，跨时期、跨项目的比较就会得出错误结论。

**Why it matters** (for the introduction): prior work (e.g. Borle et al. 2018) uses “was the test file created first” as an indicator of TDD. If this indicator drifts systematically with commit practice, comparisons across periods and projects will mislead.

**核心立场**：文件创建顺序只是测试先行的间接证据。Git 记录快照，不记录编辑顺序、测试运行与失败、重构步骤。本研究不判断项目是否采用 TDD。

**Position**: file creation order is only indirect evidence of test-first development. Git records snapshots, not the order of edits, test runs and failures, or refactoring steps. This study does not judge whether any project followed TDD.

## 3 数据与定义 · Data and Definitions

研究对象为 5 个 Apache Commons 项目默认分支的完整历史，截止到一个固定提交；所有定义在数据采集前冻结，写入 `config.yaml`。

We analyse the full default-branch history of five Apache Commons projects up to a fixed commit. All definitions are frozen in `config.yaml` before data collection.

**项目 · Projects**：commons-lang、commons-io、commons-collections、commons-cli、commons-csv。

选择标准：Java；Maven 目录结构（`src/main/java`、`src/test/java`）；历史 15 年以上，横跨 SVN 导入、Git、GitHub PR 三个阶段；可在个人电脑上处理。

Selection criteria: Java; Maven layout; more than 15 years of history spanning the SVN-import, Git and GitHub-PR eras; feasible on a personal computer.

**范围 · Scope**：每个项目的默认分支，截止 SHA 与日期记入 README。 · Default branch of each project; the cut-off SHA and date are recorded in the README.

| 概念 · Concept | 定义 · Definition |
| --- | --- |
| 测试文件 · Test file | 位于 `src/test/java/`，文件名匹配 `*Test.java`、`Test*.java`、`*Tests.java`、`*TestCase.java` · Under `src/test/java/`, named by one of these patterns |
| 生产文件 · Production file | 位于 `src/main/java/` 的 `.java` 文件 · Any `.java` file under `src/main/java/` |
| 配对 · Pair | 命名约定：`src/test/java/x/FooTest.java` ↔ `src/main/java/x/Foo.java`；分析单位是配对 · Naming convention; the pair is the unit of analysis |
| 文件谱系 · File lineage | 沿 PyDriller 的 RENAME 记录（`old_path → new_path`）串起的同一文件的所有路径 · All paths of one file, chained through PyDriller RENAME records |
| 创建提交 · Creation commit | 文件谱系中最早出现 ADD 的提交 · The earliest ADD in the lineage |
| 先后关系 · Order | 提交图的祖先关系（`git merge-base --is-ancestor`）；时间戳不用于判断先后 · Ancestry in the commit graph; timestamps are not used to order commits |

**分类 · Classification**：每个生产类按其配对测试的创建提交归入一类。 · Each production class is classified by the creation commit of its paired test.

| 类别 · Category | 条件 · Condition |
| --- | --- |
| before | 测试的创建提交是生产类创建提交的严格祖先 · The test's creation commit is a strict ancestor of the production class's |
| same | 两者在同一提交中创建 · Both created in the same commit |
| after | 生产类的创建提交是测试创建提交的严格祖先 · The production class's creation commit is a strict ancestor of the test's |
| unordered | 两个提交互不为祖先（并行分支），单独计数 · Neither commit is an ancestor of the other (parallel branches); counted separately |
| 无测试 · untested | 截止日仍找不到配对测试 · No paired test by the cut-off |

**时期 · Periods**：按生产类创建提交的 author date，每 3 年一段；日期只用于分段，不用于判断先后。 · Three-year bins by the author date of the production class's creation commit; dates are used for binning only, never for ordering.

**工作流标签 · Workflow labels**（每个提交一个 · one per commit）：

| 标签 · Label | 识别规则 · Rule |
| --- | --- |
| SVN 导入 · SVN import | 提交信息含 `git-svn-id` · Message contains `git-svn-id` |
| PR/squash | 单父提交，且信息含 `(#数字)` · Single parent and message contains `(#n)` |
| PR merge | 信息含 `Merge pull request #` · Message contains `Merge pull request #` |
| 直接提交 · Direct | 以上皆否 · None of the above |

各项目切换到 PR 工作流的时间以该项目实际出现 PR 痕迹为准，不假设统一日期。 · Each project's switch to the PR workflow is dated from its own first PR traces; no common date is assumed.

**提交大小 · Commit size**：生产类创建提交中新增或修改的 `.java` 文件数；改动行数作辅助。 · Number of `.java` files added or modified in the production class's creation commit; changed lines as a secondary measure.

**Right censoring**：截止日前 12 个月内创建的生产类不纳入统计，避免把“还没来得及写测试”算作“无测试”。 · Production classes created in the 12 months before the cut-off are excluded, so that “not yet tested” is not counted as “untested”.

**批量导入 · Bulk imports**：SVN 迁移后的首个提交，以及单次新增超过 50 个 `.java` 文件的提交。主分析中排除，单独报告数量与涉及的配对数。 · The first commit after SVN migration and any commit adding more than 50 `.java` files. Excluded from the main analysis; their count and affected pairs are reported separately.

## 4 分析设计 · Analysis Design

RQ1 描述趋势，RQ2 检验趋势能否由提交方式解释；H2 的主要检验是加入提交方式变量后年份系数的衰减。

RQ1 describes the trend; RQ2 tests whether commit practice explains it. The main test of H2 is how much the year coefficient shrinks once commit-practice variables are added.

### 4.1 RQ1：趋势 · Trend

1. 按项目、按时期计算四类比例（before / same / after / 无测试），配 Wilson 95% 置信区间。

   Per project and period, compute the shares of before / same / after / untested with Wilson 95% confidence intervals.
2. 趋势检验用逻辑回归 `is_same ~ year + project`；对 before 和“无测试”各做一次同样的回归。

   Test the trend with logistic regression `is_same ~ year + project`; repeat for before and for untested.
3. 报告配对覆盖率，以及 unordered 的数量（若占比很小，说明后合并处理）。

   Report linking coverage and the number of unordered pairs (merged with a note if negligible).

### 4.2 RQ2：提交方式的解释力 · Explanatory power of commit practice

1. **模型对比 · Model comparison**：在 RQ1 模型中加入 `log(commit_size)` 和 `is_squash`，比较年份系数的变化（衰减比例）。

   Add `log(commit_size)` and `is_squash` to the RQ1 model and compare the year coefficient (attenuation).
2. **分层复核 · Stratified re-analysis**：只保留小提交（≤ 5 个 `.java` 文件）且非 squash 的配对，重画趋势。趋势消失则支持 H2；趋势仍在则削弱 H2。

   Keep only small (≤ 5 `.java` files), non-squash commits and redraw the trend. If the trend disappears, H2 is supported; if it persists, H2 is weakened.
3. **描述 · Description**：各时期提交大小中位数与 squash 提交占比，说明提交方式本身确实在变。

   Median commit size and share of squash commits per period, showing that commit practice itself changes.

### 4.3 图表清单 · Figures and tables

| 编号 · ID | 内容 · Content | 对应 · Answers |
| --- | --- | --- |
| 表 1 · Table 1 | 项目概况：提交数、生产类数、配对数、覆盖率、批量导入数 · Project overview: commits, production classes, pairs, coverage, bulk imports | 背景 · Context |
| 图 1 · Figure 1 | 各项目各时期的分类比例堆叠图（核心图）· Stacked shares per project and period (core figure) | RQ1 |
| 图 2 · Figure 2 | 全部配对 vs 小提交非 squash 子集的 same 比例趋势 · same-commit trend: all pairs vs small non-squash subset | RQ2 |
| 表 2 · Table 2 | 两个模型的年份系数、提交方式系数及置信区间 · Year and commit-practice coefficients with CIs for both models | RQ2 |
| 表 3 · Table 3 | 可靠性检验结果（见第 5 节）· Reliability checks (Section 5) | 方法有效性 · Validity |

## 5 可靠性检验 · Reliability Checks

三项检验都服务于同一个问题：观察到的趋势会不会是测量误差造成的？写在方法部分，结果简短汇报。

All three checks serve one question: could the observed trend be a measurement artefact? They are described in the method section and reported briefly.

### 5.1 按时期分层的人工抽查 · Period-stratified manual check

每个时期随机抽 20 对，约 5 个时期共 100 对；其中 40 对由两人独立判断并计算 Cohen's κ，分歧由第三人裁决。

Randomly sample 20 pairs per period, about 100 pairs over 5 periods; 40 are judged independently by two members to compute Cohen's κ, with a third member resolving disagreements.

| 检查项 · Check | 判断标准 · Criterion |
| --- | --- |
| 配对是否正确 · Correct link | 该测试确实在测该生产类 · The test actually exercises this production class |
| 创建提交是否正确 · Correct creation commit | 没有把移动或重命名当作新建 · No move or rename mistaken for creation |
| before 是否可信 · Credible before | 测试创建时是否已经在测该类 · The test targeted this class when created |

**关键指标 · Key measure**：准确率在不同时期之间是否稳定。早期准确率明显更低，则趋势本身可疑。 · Whether accuracy is stable across periods. If early periods are clearly less accurate, the trend itself is suspect.

### 5.2 重命名影响 · Effect of rename tracking

关闭重命名追踪重跑一次，报告各时期的分类翻转率。

Re-run with rename tracking switched off and report the per-period rate of pairs whose category flips.

### 5.3 排序一致性 · Ordering consistency

统计各时期中 author date 顺序与祖先关系顺序矛盾的配对数，以及 unordered 的数量。

Count, per period, the pairs whose author-date order contradicts ancestry, and the number of unordered pairs.

## 6 结果解读与讨论 · Interpretation and Discussion

解读规则在看到数据前确定，避免事后找解释。 · Interpretation rules are fixed before seeing the data, to avoid post-hoc explanations.

| 结果 · Result | 结论 · Conclusion |
| --- | --- |
| same 上升，控制提交方式后消失 · same rises, vanishes after controlling for commit practice | 变化来自提交方式；近年 Git 历史在结构上越来越无法显示测试先行 · Change stems from commit practice; recent history is structurally less able to show test-first |
| same 上升，小提交非 squash 子集中仍存在 · same rises and persists in the small non-squash subset | 与“测试越来越多地与代码同步编写”一致，但无法区分测试先行与同步编写 · Consistent with tests increasingly written alongside code, but cannot separate test-first from concurrent writing |
| before 有变化 · before changes | 只说明测试规格提前进入仓库的情况增减，不说明 TDD 循环 · Only shows test specifications entering the repository earlier more or less often, not the TDD cycle |
| 各时期准确率差异大 · accuracy differs across periods | 趋势结论降级，测量误差本身成为主要发现 · Trend claims are downgraded; measurement error becomes a main finding |
| 没有趋势 · no trend | 报告“无证据表明变化”，并结合检验效力讨论 · Report no evidence of change, discussed with statistical power |

**讨论必须回到的问题 · The question the discussion must return to**：创建顺序作为 TDD 证据，能说明什么、不能说明什么。文件创建顺序看不到编辑顺序、测试运行与失败、重构；squash 合并还会把本可见的先后关系抹掉。

What creation order can and cannot say as evidence of TDD. It cannot show edit order, test runs and failures, or refactoring; squash merging also erases ordering that would otherwise be visible.

## 7 有效性威胁 · Threats to Validity

| 类型 · Type | 威胁 · Threat | 应对 · Mitigation |
| --- | --- | --- |
| 构念 · Construct | 创建顺序 ≠ 编写顺序 ≠ TDD · Creation order ≠ writing order ≠ TDD | 结论只谈“进入历史的顺序”，不谈 TDD 采用 · Claims limited to order of entry into history, not TDD adoption |
| 构念 · Construct | 工作流标签从提交信息推断，可能漏判 · Workflow labels inferred from messages may be missed | 在人工抽查中顺带核对标签 · Labels checked during the manual sample |
| 内部 · Internal | 配对错误、重命名漏追 · Linking errors, missed renames | 第 5 节的分层抽查与翻转率 · Section 5 stratified check and flip rates |
| 内部 · Internal | squash、rebase 改写历史 · Squash and rebase rewrite history | 作为研究变量建模，而非仅列为局限 · Modelled as study variables, not just listed |
| 内部 · Internal | 同一提交产生多个配对，彼此不独立 · Pairs from one commit are not independent | 同时在提交层面报告结果 · Also report results at commit level |
| 外部 · External | 只研究 5 个小型 Apache Commons 组件库 · Only five small Apache Commons libraries | 明确限定结论适用范围 · Scope of conclusions stated explicitly |

## 8 伦理与复现 · Ethics and Reproducibility

只收集分析所需的提交与文件元数据，按项目和时期汇总；在收集数据前向讲师确认是否需要伦理审批。

We collect only the commit and file metadata the analysis needs and aggregate by project and period. Whether ethics approval is needed is confirmed with the lecturer before collection.

**数据最小化 · Data minimisation**

- 不收集作者姓名、邮箱、账号；PyDriller 读出的作者字段直接丢弃。 · No author names, emails or accounts; author fields are discarded on read.
- 只按项目与时期报告，不识别、不排名个人开发者。 · Results by project and period only; no individual developer is identified or ranked.
- 提交 SHA 可回溯到公开身份，只在复现所需处保留。 · Commit SHAs can be traced to public identities, so they are kept only where reproduction needs them.

**审批确认 · Approval check**：向 Jens Krinke 说明仓库、收集字段与预期结果，确认前不开始采集；回复记入伦理附录。 · Send Jens Krinke the repositories, fields and intended results; no collection until clarified; record the reply in the ethics appendix. 必引 · Required reading: [Gold & Krinke (2022)](https://doi.org/10.1007/s10664-021-10057-7).

**ZIP 内容 · ZIP contents**

| 路径 · Path | 内容 · Content |
| --- | --- |
| `README.md` | 仓库 URL、截止 SHA、依赖版本、运行命令、输出与报告图表的对应 · Repo URLs, cut-off SHAs, versions, commands, output-to-report mapping |
| `config.yaml` | 项目列表、截止提交、各项阈值 · Projects, cut-offs, thresholds |
| `src/extract.py` | 数据抽取、文件谱系、工作流标签 · Extraction, lineage, workflow labels |
| `src/classify.py` | 配对、祖先关系判定、分类 · Linking, ancestry, classification |
| `src/analysis.ipynb` | 统计模型与图表 · Models and figures |
| `data/` | 汇总后的结果表与人工标注表，不含作者信息 · Aggregated tables and annotations, no author data |
| `outputs/` | 与报告图表一一对应 · One file per report figure or table |

不打包克隆的仓库或完整历史，由复核者按 README 从原仓库重现。 · No cloned repositories or full histories are shipped; reviewers reproduce from the upstream repositories via the README.

## 9 报告结构与篇幅 · Report Structure and Page Budget

正文预算共 4.0 页，图表计入所在章节。 · The main text totals 4.0 pages; figures and tables count towards their sections.

| 章节 · Section | 内容 · Content | 页 · Pages |
| --- | --- | --- |
| 摘要 · Abstract | 问题、方法、主要发现 · Problem, method, main findings | 0.1 |
| 1 引言 · Introduction | 快照限制、两种对立解释、RQ1–RQ2、H1–H2、为什么重要 · Snapshot limit, rival explanations, RQs, hypotheses, motivation | 0.45 |
| 2 相关工作 · Related Work | TDD 实证、共同演化、以创建顺序为指标的研究、仓库挖掘陷阱 · TDD evidence, co-evolution, creation-order indicators, mining pitfalls | 0.5 |
| 3.1 数据、配对与先后判定 · Data, linking, ordering | 第 3 节定义 · Section 3 definitions | 0.45 |
| 3.2 时期、工作流标签、censoring · Periods, labels, censoring | 第 3 节后半 · Rest of Section 3 | 0.3 |
| 3.3 模型与可靠性检验 · Models and reliability | 第 4–5 节方法 · Methods of Sections 4–5 | 0.35 |
| 4.1 RQ1 趋势 · RQ1 trend | 表 1、图 1 · Table 1, Figure 1 | 0.5 |
| 4.2 RQ2 提交方式 · RQ2 commit practice | 图 2、表 2 · Figure 2, Table 2 | 0.5 |
| 4.3 可靠性结果 · Reliability results | 表 3 · Table 3 | 0.25 |
| 5 讨论与有效性威胁 · Discussion and threats | 第 6–7 节 · Sections 6–7 | 0.5 |
| 6 结论 · Conclusion | 回答主问题 · Answer the main question | 0.1 |
| 参考文献 · References | 单独 1 页 · Separate page | — |
| 伦理附录 · Ethics appendix | 单独 1 页 · Separate page | — |
| AI 使用附录、Declarations | 不计页数；Declarations 按作业原文 · Not counted; Declarations verbatim from the brief | — |

**相关文献起点 · Starting literature**（引用前逐条核对 · verify each before citing）：Borle et al. 2018；Beller et al. 2015；Fucci et al. 2017；Zaidman et al. 2011；Lubsen, Zaidman & Pinzger 2009；Marsavina, Romano & Zaidman 2014；Pinto, Sinha & Orso 2012；Bird et al. 2009；Van Rompaey & Demeyer 2009；White & Krinke 2022；Spadini et al. 2018 (PyDriller)；Gold & Krinke 2022。

## 10 分工、时间表与待确认事项 · Roles, Schedule and Open Items

每人承担一项技术工作并撰写对应章节，写作量大致相等；第 5 节讨论在结果出来后全组讨论再执笔。

Each member owns one technical task and writes the matching sections, with roughly equal writing loads; the discussion is drafted after a whole-group meeting on the results.

| 成员 · Member | 技术工作 · Technical work | 写作 · Writing |
| --- | --- | --- |
| 成员 1 · Member 1 | 数据管道：抽取、谱系、祖先关系、分类 · Pipeline: extraction, lineage, ancestry, classification | §3.1、ZIP 与 README · §3.1, ZIP and README |
| 成员 2 · Member 2 | 时期与工作流标签规则；RQ2 模型 · Period and workflow-label rules; RQ2 models | §1 引言、§4.2、§5 讨论 · §1, §4.2, §5 |
| 成员 3 · Member 3 | 人工抽查方案与执行；重命名影响分析 · Manual check design and execution; rename analysis | §3.3 可靠性部分、§4.3 · §3.3 reliability part, §4.3 |
| 成员 4 · Member 4 | RQ1 统计与全部图表；最终统稿 · RQ1 statistics and all figures; final edit | §3.2、§4.1 |
| 成员 5 · Member 5 | 文献、伦理邮件、第二标注人、AI 附录汇总 · Literature, ethics email, second annotator, AI appendix | §2、伦理附录、摘要与结论 · §2, ethics appendix, abstract and conclusion |
