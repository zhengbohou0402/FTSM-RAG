# FTSM-RAG 秋招版运行与验证

## 启动和停止

本机双击项目根目录的 **Start-Career.command**，或在项目根目录运行以下命令。需 Docker Compose v2、Python 3、OpenSSL。首次构建需要联网下载依赖，Java、Node 与 Python 运行环境由 Docker 构建。

```bash
bash scripts/career.sh up
bash scripts/career.sh ps
bash scripts/career.sh check
bash scripts/career.sh down
```

本机入口为 [聊天](http://127.0.0.1:18080/)、[Analytics](http://127.0.0.1:18080/dashboard) 和 [预设答辩演示](http://127.0.0.1:18080/demo)。如端口冲突，请在运行命令前设置同一个 CAREER_PORT。down 保留卷和报告。不要混用旧的 stack_docker.sh 与本启动脚本。

真实生成依赖可用的 Vertex AI 服务。项目 .env 提供 VERTEX_PROJECT_ID 和可选 VERTEX_LOCATION。脚本默认以只读方式挂载项目内 .gcp/application_default_credentials.json，也支持通过 CAREER_ADC 指定本机已配置的 ADC 文件绝对路径。请勿把凭据、.runtime、数据库或原始会话放入公开仓库。

Docker 工程 ftsm-career 包含 Spring Cloud Gateway、用户、会话、知识管理、Python RAG、MySQL 和 RabbitMQ 七个容器。只有网关端口暴露到本机。首次启动从原清单复制索引文件和 Chroma 副本到 .runtime/career，后续重启沿用副本。缺少索引时启动为空库，原始知识库需要单独准备。历史 v3 结果仅只读挂载，未复制原缓存和原会话。

## 现场演示顺序

1. 从聊天首页创建新会话，依次使用不同语种，每种语言开一个新会话。可以用 “Where is the FTSM library?”、“FTSM 图书馆在哪里？”、“請問 FTSM 圖書館在哪裡？” 和 “Di manakah perpustakaan FTSM?”。选择语言依据是原始问题的文字与词汇，显式的语言要求优先，短句与混合语可能误判。
2. 展开本次回答下方的 **Response details**。浏览器时间包含前端请求和网络，服务器时间覆盖流式处理，首段文本不计思考标记。Agent 包含工具检索，Final model turn 是最后一次工具返回到模型完成的墙钟时间。并行检索中的向量化、Chroma 和 BM25 存在重叠，不可直接相加。历史会话只保存回答和来源，不追溯展示耗时。
3. 新会话重复同一个问题可观察缓存命中，原会话追问可观察多轮绕过缓存。命中受模型、回答语言、索引版本、过期时间和相似度共同影响。
4. 进入 Analytics → Evaluation runs 切换回放与实测。Viva Demo 仍是离线预设示例，不充当实时生成证据。

## 自动评测

```bash
# 只对已保存的 v3 输出重新评分，不调用云模型
bash scripts/career.sh eval replay --min-hit 0.90
# 以下命令会调用 Vertex AI，可能产生费用
bash scripts/career.sh check --live
bash scripts/career.sh eval smoke
bash scripts/career.sh eval live --limit 10
bash scripts/career.sh eval live
```

每次评测写入独立的 .runtime/career/reports/<UTC时间-随机ID>/，完成后自动发布 summary.json，网页可通过 Reload runs 读取最近 30 次。inputs.json 记录回放输入哈希或实时运行配置。cases.csv 列出逐题数据，实时运行额外写入 JSON、Markdown、CSV 及增量进度。--min-hit 低于设定的可回答题正文命中率时返回非零退出码，供持续集成使用。未完成的运行不会在页面上冒充成功结果。

replay 使用历史 105 题，答案关键词只对 85 道可回答题计分，20 道拒答题沿用原始自动标记。历史时延来自原记录。smoke 为 4 题实时 RAG 测试。live 使用当前代码重新检索、生成和评测，默认覆盖全部题目。两类实时评测均走独立的单次检索问答路径，不调用浏览器 Agent。原始关键词中部分仅为英文，正确翻译也可能不命中。正文命中率不能当作事实正确率。

## 本轮验收

- 4 次通过 Java 网关的真实 Vertex AI 查询分别得到简中、繁中、英文和马来语回答，Java 会话服务能读回答案。4 次均执行了原生重排。
- 对齐 Java 和 Python 的知识库统计，共 32 个索引文档和 967 个切片。浏览器验证了缓存命中、多轮追问、耗时展开、评测切换与未命中列表。
- 历史回放正文命中 77/85，附加来源后为 83/85，裸模型 59/85。自动拒答标记 19/20。
- 新的 4 题小样本来源命中 4/4，正文关键词命中 3/4。campus_bus_ms 的马来语回答包含 “laluan bas”，英文预期关键词为 “bus” 和 “route”。该题仍记为自动未命中。
- 实时查询属于小样本功能验证，没有重跑整套 105 题云端实验，也未做并发容量认证。
