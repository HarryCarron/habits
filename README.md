# sheet-habits

Track habits in a Google Sheet you own. Log with one tap on your phone or one
command on your laptop. You describe your habits in [`.habitrc`](.habitrc), and
the sheet is built from it.

- One tab per habit: a timestamp and a value
- A `Daily` tab with every habit side by side
- A `Dashboard`: tick one habit for its own chart, or several to compare them as
  a percentage of each one's first week

## You need

- A Google account
- Node 22 or later
- The [Apps Script API](https://script.google.com/home/usersettings) switched on

## Set up

Edit `.habitrc`. The comments at the top explain every setting. Then:

```bash
npm install -g @google/clasp
clasp login
clasp create-script --type sheets --title "Habits" --rootDir apps-script
git checkout apps-script/appsscript.json   # restore the web app settings
node sync.js --push
clasp open-script
```

> clasp's built-in login is due to be disabled on 1 March 2027. After that, make
> your own Desktop OAuth client and run `clasp login --creds <file>`.

1. In the script editor, choose `setup` and press **Run**. Approve the access it
   asks for.
2. Run `clasp create-deployment --description "Habits"`.
3. Your web app URL is `https://script.google.com/macros/s/<deployment ID>/exec`.
4. In the sheet, check the time zone under **File > Settings**.

**Keep the URL private.** Anyone who has it can add entries.

The sheet's formulas use commas, so leave the sheet's locale as one that does,
such as the United Kingdom or the United States.

## Log from an iPhone

Make one shortcut per habit in the Shortcuts app:

1. **Get Contents of URL**: your URL, method **POST**, form field `habit` with the
   habit's ID. Add a `value` field unless you want the default.
2. **Show Notification**: the result of step 1.

To be asked for the value each time, put **Ask for Input** (number) first and use
its answer as `value`.

Add shortcuts to your Home Screen, or set one under
**Settings > Accessibility > Touch > Back Tap**.

## Log from a laptop (Linux or macOS)

Add to `~/.zshrc` or `~/.bashrc`:

```bash
export HABIT_URL='your web app URL'
source /path/to/sheet-habits/habits.sh
```

```bash
habit snus                          # the default value
habit snus 4
habit screen-time 190 2026-12-31    # fill in a past day
```

## Change your habits

1. Edit `.habitrc`.
2. `node sync.js --push`
3. Run `setup` again in the script editor.
4. `clasp update-deployment <deployment ID>`, which keeps the same URL.

Logged rows are never rewritten. To fix a mistake, edit or delete the row in the
habit's tab.

## Tests

```bash
node --test
```
