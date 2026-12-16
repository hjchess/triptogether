# Contributing

Use Node 24.8+ in the 24.x line. Run `npm ci` then `npm run dev` for the local UI. Test the shared API with `npm run build && npm start` and a test CREATE_KEY.

Run `npm test` for currency, date and authorization checks. To exercise the production build in a mobile browser, install Python Playwright and Chromium, then run the following commands.

```sh
npm run build
python -m pip install playwright
python -m playwright install chromium
python tests/mobile.py
```

Set CHROME_BIN to use an existing Chromium binary. After an interface change, run `python tests/shots.py` to regenerate the README images. Without a database URL the local server uses a SQLite file in `.data`.

Please explain changes to sync behavior, money or permissions in the pull request. Include a regression test. For UI work, review a narrow phone and all language options. Only use fictional data in tests and screenshots.

