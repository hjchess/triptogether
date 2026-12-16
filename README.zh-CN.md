<p align="center">
  <img src="docs/hero.zh-CN.png" alt="TripTogether：手机上的共享行程和多人分账" width="100%">
</p>

# TripTogether

[English](README.md) · [部署说明](docs/deploy.md)

把一群人的行程、清单和分账放在一起。没信号也能用，朋友扫码加入，数据存在你自己的云数据库里。

| 准备清单 | 分摊费用 | 扫码邀请 |
| :---: | :---: | :---: |
| ![准备清单](docs/checklist.zh-CN.png) | ![新增消费](docs/expense.zh-CN.png) | ![邀请](docs/invite.zh-CN.png) |

## 部署

只需要一个人做一次，大约五分钟，朋友打开链接就行。Vercel 和 Neon 的免费方案足够一趟多人旅行使用。

### 方法一：点按钮

什么都不用装。

[![一键部署](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhjchess%2Ftriptogether&project-name=triptogether&repository-name=triptogether&env=CREATE_KEY&envDescription=Choose%20a%20long%20passphrase.%20You%20will%20enter%20it%20when%20creating%20a%20shared%20trip.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)

1. 登录 Vercel。
2. 接受它提供的 Neon 数据库，选免费方案。
3. `CREATE_KEY` 填一个自己编的长口令并存好。
4. 点 **Deploy**，完成后打开 Vercel 给你的网址。

### 方法二：复制三行命令

需要先装 [Git](https://git-scm.com/downloads) 和 [Node.js 24](https://nodejs.org)。Windows、macOS、Linux 命令都一样。

```sh
git clone https://github.com/hjchess/triptogether.git
cd triptogether
node scripts/deploy.mjs
```

浏览器会弹出来让你登录。之后脚本会自动建项目、建数据库、生成创建密钥并上线，最后显示：

```text
Done.

  Your app       https://triptogether-example.vercel.app
  Creation key   k7mfp-2xq9d-w4hts-r8vbn
```

打开这个网址，点「新建旅行」。每创建一趟多人旅行输入一次创建密钥，朋友不需要。

中途断了就重新运行最后一行，它会接着做。以后要更新，先运行 `git pull`，再运行同一行。

`vercel.app` 域名在中国大陆可能打不开。同行者在大陆的话，请在 Vercel 绑定自己的域名。想用 Supabase，见[部署说明](docs/deploy.md)。

## 用 prompt 生成行程

1. 把下面的内容复制给任意 AI 助手，把上半部分换成你们自己的信息。
2. 在应用里点「导入」，粘贴 AI 的回答。
3. 选择你的名字，输入创建密钥并保存。记下它给你的恢复码。
4. 打开「设置 → 成员」，把二维码发给朋友。朋友填写你预先写好的名字，就会直接认领那个身份。

```text
帮我们规划一次多人旅行，并输出 TripTogether 能导入的 JSON。

谁去：Robin、Noor、Ellis、Kai。Robin 和 Noor 是一对，合并结算。
去哪：新西兰南岛，皇后镇出发、皇后镇结束。
时间：2027 年 1 月 2 日到 6 日。
语言：标题用中文，地点保留地图能搜到的名称。
货币：最后用 AUD 结算，当地花 NZD，按 1 NZD = 0.90 AUD 算。
已付款：Robin 付了 300 NZD 小屋定金，由 Robin、Noor、Ellis 分摊。
行程要求：每天开车不超过 3 小时，安排一次徒步和一个自由下午。
已预订：皇后镇湖边小屋，1 月 2 日到 4 日。

规则：
- 信息不够先问我，问清楚再写 JSON。
- 不要编造预订、费用或汇率。
- 日期用 YYYY-MM-DD 且在旅行期间内，时间用 24 小时制 HH:MM。
- "theme" 从 Mountains、Coast、Desert、City 里选最适合目的地的。
- "kind" 只能是 activity、stay、task、cost。stay 必须有 "end"（退房日）。
- 最外层的 "currency" 是结算货币。其他币种的 cost 必须写 "rate"，
  即 1 单位该货币等于多少结算货币。
- "split" 写由谁分摊。份数不同写 {"Robin": 2, "Kai": 1}，不写就是所有人平分。
- 人名必须和 "people" 里完全一致。
- 只输出一个 JSON 代码块，格式如下：

{
  "title": "South Island loop",
  "place": "Queenstown, New Zealand",
  "theme": "Mountains",
  "start": "2027-01-02",
  "end": "2027-01-06",
  "currency": "AUD",
  "people": [
    { "name": "Robin", "group": "Robin & Noor" },
    { "name": "Noor", "group": "Robin & Noor" },
    { "name": "Ellis" },
    { "name": "Kai" }
  ],
  "lines": [
    { "kind": "stay", "title": "Lakefront cabin", "date": "2027-01-02", "end": "2027-01-04", "place": "Queenstown" },
    { "kind": "activity", "title": "Drive to Wanaka", "date": "2027-01-03", "time": "08:00", "place": "Wanaka" },
    { "kind": "task", "title": "Book the campervan", "date": "2027-01-02", "owner": "Ellis" },
    { "kind": "cost", "title": "Cabin deposit", "date": "2027-01-02", "payer": "Robin", "amount": 300, "currency": "NZD", "rate": 0.9, "split": ["Robin", "Noor", "Ellis"] }
  ]
}
```

也可以不用 AI，点「新建旅行」自己填。

## 钱怎么算

- **结算货币**：每趟旅行选一种，例如 AUD，所有余额都按它显示。创建后不能改。
- **其他币种**：每笔消费保留自己的币种和汇率。300 NZD 按 0.90 算就是 270 AUD。可以自动获取当前汇率，也可以填银行实际用的汇率。
- **谁来分摊**：平均、按份数或按具体金额，只算参与的人。
- **情侣和家庭**：填相同的分组名，点「分组」就合并结算。
- **结清**：应用会列出谁该付给谁，登记还款后余额自动更新。

## 主题

配色和插画跟着目的地走。填目的地时应用会推荐一套，也可以在「设置」里改。同行的人看到的是同一套，支持深色模式。

![山野、海岸、沙漠、城市四套主题](docs/themes.zh-CN.png)

## 语言

应用顶部可切换英文、简体中文、西班牙语和法语，每个人各选各的。行程内容保持原来的语言。

## 出发前

每台手机都打开一次，选「添加到主屏幕」，确认显示「离线可用」。没信号时的修改会在联网后自动上传。请用系统浏览器打开，微信内无法使用。

项目采用 [MIT 许可证](LICENSE)。
