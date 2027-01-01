# Snus tracker

Log each nicotine pouch with one tap or one command, into a Google Sheet you own.
Each pouch is one row: a timestamp and a strength in mg. The sheet charts pouches
per day, mg per day and time of day.

## You need

- A Google account
- Node 22 or later
- The [Apps Script API](https://script.google.com/home/usersettings) switched on

## Set up

```bash
git clone <this repo> && cd snus-tracker
npm install -g @google/clasp
clasp login
clasp create-script --type sheets --title "Snus tracker" --rootDir apps-script
git checkout apps-script/appsscript.json   # restore the web app settings
clasp push -f
clasp open-script
```

> clasp's built-in login is due to be disabled on 1 March 2027. After that, make
> your own Desktop OAuth client and run `clasp login --creds <file>`.

Then:

1. In the script editor, choose `setup` and press **Run**. Approve the access it
   asks for. This builds the tabs and charts.
2. Run `clasp create-deployment --description "Snus tracker"`.
3. Your web app URL is `https://script.google.com/macros/s/<deployment ID>/exec`.
4. In the sheet, check the time zone under **File > Settings**.

**Keep the URL private.** Anyone who has it can add entries.

### Without clasp

Create a Google Sheet, open **Extensions > Apps Script**, paste in
`apps-script/Code.js`, run `setup`, then **Deploy > New deployment > Web app**
with "Execute as: Me" and "Who has access: Anyone".

## Log from an iPhone

In the Shortcuts app, make a shortcut with two actions:

1. **Get Contents of URL**: your URL, method **POST**, form field `strength`.
2. **Show Notification**: the result of step 1.

Add it to your Home Screen, or set it under
**Settings > Accessibility > Touch > Back Tap**.

## Log from a laptop (Linux or macOS)

Add to `~/.zshrc` or `~/.bashrc`:

```bash
export SNUS_URL='your web app URL'
source /path/to/snus-tracker/snus.sh
```

Then run `snus`, or `snus 4` for a 4 mg pouch.

## Changing things

Your usual strength is `DEFAULT_STRENGTH_MG` in `apps-script/Code.js`. After
editing, run `clasp push`, then `clasp update-deployment <deployment ID>` so the
URL stays the same.

To fix a mistake, edit or delete the row in the `Log` tab.
