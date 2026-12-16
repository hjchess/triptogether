<p align="center">
  <img src="docs/hero.png" alt="TripTogether: a shared itinerary and group expenses on two phones" width="100%">
</p>

<p align="center">
  <a href="#deploy-it">Deploy</a> · <a href="#plan-your-trip-with-a-prompt">Prompt</a> · <a href="#how-money-is-split">Money</a> · <a href="#themes">Themes</a> · <a href="README.zh-CN.md">简体中文</a>
</p>

# TripTogether

One place for a group's itinerary, checklist and shared costs. It works without signal, friends join by QR code, and the data sits in your own cloud database.

It started on a road trip around New Zealand's South Island, when four friends kept asking the same three questions. Where are we sleeping tonight? Who booked the next stop? Who owes whom?

| Keep a checklist | Split a cost | Invite by QR code |
| :---: | :---: | :---: |
| ![Checklist](docs/checklist.png) | ![New expense](docs/expense.png) | ![Invitation](docs/invite.png) |

## Deploy it

One person does this once, in about five minutes. Friends only open a link. The free plans of Vercel and Neon are enough for a group trip.

### Option 1: press a button

Nothing to install.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhjchess%2Ftriptogether&project-name=triptogether&repository-name=triptogether&env=CREATE_KEY&envDescription=Choose%20a%20long%20passphrase.%20You%20will%20enter%20it%20when%20creating%20a%20shared%20trip.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)

1. Sign in to Vercel.
2. Accept the Neon database it offers and choose the free plan.
3. For `CREATE_KEY`, make up a long passphrase and save it.
4. Press **Deploy**, then open the address Vercel gives you.

### Option 2: copy three lines

You need [Git](https://git-scm.com/downloads) and [Node.js 24](https://nodejs.org). The commands are the same on Windows, macOS and Linux.

```sh
git clone https://github.com/hjchess/triptogether.git
cd triptogether
node scripts/deploy.mjs
```

A browser window opens so you can sign in. After that the script creates the project and the database, makes a creation key and publishes the app. It ends like this:

```text
Done.

  Your app       https://triptogether-example.vercel.app
  Creation key   k7mfp-2xq9d-w4hts-r8vbn
```

Open the address and choose **New trip**. Enter the creation key once per shared trip. Friends never need it.

If something stops halfway, run the last line again. It continues where it left off. To update later, run `git pull` and then the same line.

Using Supabase or your own domain? See [Deploy](docs/deploy.md).

## Plan your trip with a prompt

1. Copy the prompt below into ChatGPT, Claude or any other assistant. Replace the top part with your own trip.
2. In the app choose **Import** and paste the answer.
3. Pick your name, enter your creation key and save. Keep the recovery code it shows you.
4. Go to **Settings → Member** and send the QR code. Friends who enter the name you planned for them take over that entry.

```text
Plan our group trip and return it as JSON for TripTogether.

WHO: Robin, Noor, Ellis, Kai. Robin and Noor are a couple and settle as one.
WHERE: South Island, New Zealand. Start and finish in Queenstown.
WHEN: 2 to 6 January 2027.
LANGUAGE: Write titles in English. Keep place names searchable on a map.
MONEY: Settle in AUD. We spend in NZD. Use 1 NZD = 0.90 AUD.
ALREADY PAID: Robin paid a 300 NZD cabin deposit for Robin, Noor and Ellis.
ITINERARY: Max 3 hours of driving a day. One hike, one free afternoon.
BOOKED: Lakefront cabin in Queenstown, 2 to 4 January.

Rules:
- Ask me about anything missing before you write the JSON.
- Do not invent bookings, costs or exchange rates.
- Dates are YYYY-MM-DD and inside the trip. Times are 24-hour HH:MM.
- "theme" is Mountains, Coast, Desert or City. Pick what suits the place.
- "kind" is activity, stay, task or cost. A stay needs "end" (check-out).
- "currency" at the top is what we settle in. A cost in another currency
  needs "rate": how much 1 unit is worth in the settlement currency.
- "split" lists who shares a cost. Use {"Robin": 2, "Kai": 1} for uneven
  shares. Leave it out to split between everyone.
- Use each name exactly as written in "people".
- Return one JSON code block and nothing else, in this format:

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

You can also skip this and choose **New trip** to fill everything in by hand.

## How money is split

- **Settlement currency.** Choose one per trip, such as AUD. Every balance is shown in it. It cannot be changed later.
- **Other currencies.** Each expense keeps its own currency and rate. 300 NZD at 0.90 counts as 270 AUD. The app can fetch a current rate, or you can type the one your bank used.
- **Who shares it.** Split equally, by shares, or by exact amounts, between only the people involved.
- **Couples and families.** Give people the same group name, then tap **Groups** to settle as one.
- **Settling up.** The app suggests who pays whom. Record a repayment and the balances update.

## Themes

Colors and artwork follow the destination. The app suggests one of four themes as you type the place, and you can change it in **Settings**. Everyone on the trip sees the same one, in light or dark mode.

![Mountains, Coast, Desert and City themes](docs/themes.png)

## Language

Switch between English, Simplified Chinese, Spanish and French at the top of the app. Each person picks their own. Names and plans stay in the language they were written in.

## Before you leave

Open the app on each phone, choose **Add to Home Screen**, and check that the trip says **Offline ready**. Changes made without signal upload when you reconnect.

Weather, exchange rates and map links need a connection.

## More

[Deployment](docs/deploy.md) · [Customization](docs/customize.md) · [Architecture](docs/architecture.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md)

This is an early version for small groups who trust each other. Licensed under [MIT](LICENSE).
