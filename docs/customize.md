# Make it yours

## Languages

English is the fallback on a new browser. Opening the selector in the header changes only the current browser.

1. In `src/lang.ts` append the language's native name to `languages` and its BCP 47 tag to `locales` at the same index.
2. Append a pipe and the translation to each row of `phrases`. Leave an empty translation for English fallback. Keep the original column order so saved preferences still work.
3. Use `tr('English label')` for interface text. Leave traveler-entered names and notes untouched.
4. Run `npm run build` and test the longest labels on a narrow phone. For right-to-left scripts also review direction, arrows and alignment.

## Branding and features

- Themes live in three places: the palette in `src/style.css`, the artwork in `src/scenes/`, and the list and destination keywords in `src/model.mjs`. The dark palette follows the operating system.
- Replace `public/icon.svg` and both square PNG sizes. Update the name in the manifest and HTML when rebranding.
- Choose the settlement currency when creating a trip. Each expense can use a separate currency. Rates express units of the base currency per one foreign unit. Verify live quotes before saving.
- Enable games in Settings. To expand the word list, edit `game` and add corresponding language rows.
- Use a city as the destination for weather. The first geocoder result is shown with its name. Outside the forecast window, the panel can be empty.

