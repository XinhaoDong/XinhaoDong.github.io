# 会话回放地区策略

> 状态：2026-12-11 已按站长要求暂停 PostHog。网站加载入口、脚本和样式均已注释，
> 只保留 Statcounter。以下为恢复时参考的历史配置，当前不执行这些地区规则。

更新：2026-12-01（站长所在地时间）。

站长选择的是“已知限制清单之外默认自动”，不再使用最初只有五个地区的名单。
这是当前部署策略，不是对全球所有地区的法律认证。未列入限制清单，不代表已经
逐一核实当地法律。国家判断还不能完全覆盖国籍、跨州法律适用、VPN 或跨境存储问题。

适用范围：加拿大个人运营的非商业、公开学术和摄影网页；数据只供站长私下分析，
不做实名识别或跨站身份拼接，所有输入内容遮罩。PostHog 美国云的组织级
“Enable AI training on anonymized data”已关闭；按供应商条款，这只影响今后的用途。
[PostHog 条款第 5 节](https://posthog.com/terms)

## 当前实际行为

- 197 个有效、非美国的 ISO 国家/地区代码不在当前限制清单内，默认自动录制。
- 美国按州判断：40 州及 DC 自动；下列 10 州以及未知州保留访客同意。
- 当前同意地区清单包括欧盟/EEA、英国、中国大陆、韩国、越南，以及对应的法国海外地区。
- 阿联酋、瑞士、俄罗斯、沙特另列为“适用依据或其他条件待解决”，当前也保留同意。
  这四地不能概括为“法律一律要求所有网页回放先同意”。
- 保存过的拒绝/仅基础统计选择，以及 GPC/DNT 信号，优先于自动规则。无法定位或
  查询失败时使用基础统计，回放需主动开启。
- Statcounter 保持原样，与 PostHog 独立运行。本规则只控制 PostHog。

完整机器可读代码、两个实际规则的正则表达式，以及 ISO 代码来源记录在
[配置文件](../config/regional-replay-policy.json)。PostHog 实际评估的是当前请求 IP；
生产请求不发送伪造的国家或州属性。

## 美国

自动州码：

```text
AL AK AZ AR CO CT GA HI ID IN IA KS KY LA ME MA MN MS MO MT
NE NJ NM NY NC ND OH OK OR RI SC SD TN TX UT VT VA WV WI WY
DC
```

保留同意：`CA DE FL IL MD MI NV NH PA WA`。

多数自动州的一方同意规则，为网站作为通信参与方授权自身分析提供依据，
例如[纽约 §250.00](https://www.nysenate.gov/legislation/laws/PEN/250.00)、
[得州 §16.02(c)(4)](https://tcss.legis.texas.gov/docs/PE/htm/PE.16.htm)及
[联邦 §2511(2)(d)](https://uscode.house.gov/us/usc/t18/s2511/)。
这项判断以本站仅作自身分析、不收敏感表单、不进行身份拼接为范围；已关闭供应商
的可选训练用途，但此设置不等于已确认供应商所有处理活动均仅按站长指令进行。

不能直接照搬电话录音的“双向同意州”名单：

- 马萨诸塞州的 *Vita* 涉及公开网页的 IP、URL、点击和滚动，法院认为州 wiretap
  法没有清楚涵盖这类普通网页浏览。私密门户、人与人通信不在这个推论范围内。
  [判决全文](https://law.justia.com/cases/massachusetts/supreme-court/2024/sjc-13542.html)
- 康涅狄格州 §52-570d 的全员同意民事条款针对私人口头电话通信；刑事定义
  §53a-187 则承认发送方或接收方的同意。
  [民事法条](https://www.cga.ct.gov/current/pub/chap_925.htm)、
  [刑事法条](https://www.cga.ct.gov/current/pub/chap_952.htm)
- 俄勒冈州对电信与面对面对话采用不同规定。
  [§165.540](https://www.oregonlegislature.gov/bills_laws/ors/ors165.html)
- 蒙大拿州相关条款针对复制人的谈话；将纯网页 DOM/点击排除是基于条文的判断，
  不是已找到直接裁决本网站回放的判例。
  [§45-8-213](https://mca.legmt.gov/bills/2025/mca/title_0450/chapter_0080/part_0020/section_0130/0450-0080-0020-0130.html)

保留同意的十州中，PA/FL/MD/NH 有覆盖电子或电信通信的全员同意条款；
CA/NV/WA 有拦截、私密通信和第三方工具适用风险；DE/IL/MI 尤其属于边界判断。
**保留同意是当前配置选择，不等于每州都已有判例禁止所有公开网页回放。**
PA 的 *Popa* 2026 年后续判决处理的是联邦诉讼资格并送回州法院，不能解读为
认定回放合法。[判决](https://www2.ca3.uscourts.gov/opinarch/251760np.pdf)

## 中国大陆及明确的同意依据

中国《个人信息保护法》第 3 条包含境外分析、评估境内自然人行为，第 13 条没有
一般性的“合法利益”基础；本站逐人回放也不是打开公开页面所必需。因此当前保持
同意后录制。第 72 条有个人/家庭事务例外，但没有充分依据确认公开网站持续记录
陌生访客当然适用该例外。“个人、不盈利”本身不是完整结论。
[官方法条第 3、13、14、72 条](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)

2024 年跨境规则的部分小规模豁免针对评估/合同等手续，并不自动免除依法告知和
单独同意。纯境外网站直接收集还存在具体适用边界，因此本说明不宣称本站一定需要
中国标准合同，也不把“点击同意”视为解决全部跨境义务。
[2024 年规定第 5、10 条](https://www.cac.gov.cn/2024-03/22/c_1712776611775634.htm)

欧盟非必要终端存取的同意要求不限法国；英国 ICO 最新统计用途豁免明确不涵盖
逐个访客的日志、回放、操作或按 IP 跟踪。
[ePrivacy 第 5(3) 条](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219)、
[ICO 统计用途豁免说明](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)
法国海外代码单列，避免把地理上不在欧洲的法国地区误作一般自动地区。
[CNIL 关于海外适用的说明](https://www.cnil.fr/fr/recherche-scientifique-hors-sante-les-questions-reponses-de-la-cnil)

韩国当前美国云存储安排尚无已确认的非同意跨境依据；这里依赖的是跨境处理规则，
不是“所有 cookie 都必须同意”。
[PIPA 第 28-8 条](https://www.law.go.kr/lsInfoP.do?lsiSeq=270351&urlMode=engLsInfoR&viewCls=engLsInfoR)
越南 91/2025/QH15 第 11、19 条的收集前同意与例外也支持当前同意设置。
[官方文本](https://congbao.cdnchinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf)

## 其他地区与待解决条件

日本不应一律归入同意区。按照 PPC 对个人相关信息的说明，在不实名识别、不拼接身份，
且供应商相关处理符合委托处理条件的前提下，自动模式有合理依据；关闭可选训练本身
不能证明最后一项前提全部满足。不能直接套用“站方完全不处理第三方标签信息”的
另一个例外，因为站长实际会查看回放。
[PPC Q8-1 至 Q8-4](https://www.ppc.go.jp/personalinfo/faq/APPI_QA/)

巴西 LGPD 4(I) 对自然人纯个人、非经济目的有明文例外；本站当前的自动设置据此
判断，而不是仅因网页包含学术内容就套研究豁免。
[LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)

以下四地仍有待解决的条件，不能把它们写成普遍法定同意区：

| 地区 | 当前限制原因 |
| --- | --- |
| 瑞士 CH | 普通低风险追踪可采用告知和拒绝权，但当前仅页脚入口未充分解决主动显著告知；敏感或高风险画像另需同意。[FDPIC 指南](https://www.edoeb.admin.ch/dam/en/sd-web/brLL9rM3ny9d/Leitfaden%20des%20ED%C3%96B%20betreffend%20Datenbearbeitungen%20mittels%20Cookies%20und%20%C3%A4hnlichen%20Technologien%20mit%20Anhang%20A%20V.%201.1%20vom%2022.01.2025%20EN.pdf) |
| 阿联酋 AE | 现有规则和例外尚不能确认覆盖本站默认回放；个人处理自己的资料的例外不等于站长处理别人的资料。[政府说明](https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws) |
| 沙特 SA | 存在合法利益基础，但处理前的必要性、权益影响评估和跨境条件尚未完成；不能宣称同意是唯一基础。[SDAIA](https://dgp.sdaia.gov.sa/) |
| 俄罗斯 RU | 可能还涉及本地存储和跨境通知；本轮未解决。即使拿到同意，也不代表这些义务全部满足。[152-ФЗ](https://mintrud.gov.ru/docs/laws/130) |

印度目前随默认规则自动。其 DPDP 主要实体义务按官方生效通知将于 2027-05-13
进入适用期；应在 **2027-05-01 前复核规则**。这不是已设置的定时提醒，规则也不会
自动随各国法律更新。
[官方生效通知](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)

## 技术验证

`python3 scripts/check-regional-flag.py --local-only` 检查全部 249 个国家代码及
50 州、DC 的规则分区；不带参数时还测试公共旗标端点。测试只发送合成国家/州码，
不上传真实访客数据，不创建 person 或事件，不改变生产请求体。

有效地区外的代码不会因“未列入排除表”就被自动放行。US 不能命中非 US 的默认
规则，缺失州码也不会自动通过。访客此前的拒绝、浏览器隐私信号和网络失败处理沿用
已验证的客户端逻辑。服务端规则变更不改变回放 SDK、输入遮罩或 Statcounter。
