# Habits

Track habits in a Google Sheet you own. Log with one tap on your phone or one
command on your laptop. You describe your habits in a small file, and the sheet
is built from it.

- One tab per habit: a timestamp and a value
- A `Daily` tab with every habit side by side
- A `Dashboard`: tick one habit for its own chart, or several to compare them as
  a percentage of each one's first week

## You need

- A Google account
- Node 22 or later, unless you [set up without it](#set-up-without-node)

## Where the rc file lives

Your habits are described in **`~/.habitrc`**. `habits init` creates it from
[`habitrc.example`](habitrc.example) if you don't have one. The comments at the
top explain every setting. To keep it somewhere else, such as in your dotfiles,
set `HABITRC` to its full path.

For example (comments need their own line):

```ini
[snus]
name = Snus
unit = mg
goal = less
# each entry adds to the day
combine = sum
# a blank day means none
empty_days = zero
default = 6

[screen-time]
name = Screen time
unit = minutes
goal = less
# re-entering corrects the day
combine = last
# a blank day means not recorded
empty_days = unknown
target = 180
```

The other files `habits` keeps for you are in `~/.config/habits/`, including your
web app URL. Don't share or commit that folder.

## Set up

```bash
git clone https://github.com/HarryCarron/habits.git && cd habits
npm link        # adds the habits command
habits init
```

`init` walks you through it. Google needs you in the browser three times: to
switch on the Apps Script API, to sign in, and to run `setup` once and approve
access. If it stops part of the way, run it again.

It uses Google's [`clasp`](https://github.com/google/clasp), fetched when first
needed. clasp's built-in login is due to be disabled on 1 March 2027. After that,
make your own Desktop OAuth client and run
`npx @google/clasp@3 login --creds <file>` before `habits init`.

**Keep your web app URL private.** Anyone who has it can add entries.

`setup` puts the sheet on the time zone of the computer you ran `init` or `push`
on.

The sheet's formulas use commas, so leave the sheet's locale as one that does,
such as the United Kingdom or the United States.

### Running `setup`

In the script editor, open `Code.gs`, pick `setup` in the menu beside **Debug**
(it may show `doPost`) and press **Run**. The editor shows little; the new tabs
appear in the sheet.

## Use a binary

A binary has Node and clasp inside, so there is nothing else to install. Build
them on a computer that does have Node:

```bash
npm run build              # Linux, macOS and Windows, into dist/
npm run build linux-x64    # just one
```

Give someone the file for their computer. On Linux or macOS they make it
runnable, then use it as `habits`:

```bash
chmod +x habits-linux-x64
./habits-linux-x64 init
```

On Windows they run `habits-windows-x64.exe init` in a terminal. The binaries
aren't signed, so macOS and Windows will warn before running them.

## Set up without Node

If you only plan to log from your phone, you can paste the script in by hand. You
need a computer once for this, but nothing to install.

1. Create a Google Sheet, then open **Extensions > Apps Script**.
2. Replace everything in `Code.gs` with the contents of
   [`apps-script/Code.js`](apps-script/Code.js). Add this as the first line, so
   the script only asks for access to this sheet:

   ```javascript
   /** @OnlyCurrentDoc */
   ```

3. Click **+ > Script**, name it `Habits` and replace its contents with your
   habits:

   ```javascript
   const HABITS = [
     {
       id: 'snus', name: 'Snus', unit: 'mg', goal: 'less',
       combine: 'sum', empty_days: 'zero', default: 9, target: 0,
     },
   ];
   ```

4. Save, open `Code.gs`, pick `setup` in the menu beside **Debug**, press **Run**
   and approve access.
5. Choose **Deploy > New deployment**, pick **Web app**, set "Execute as" to
   **Me** and "Who has access" to **Anyone**, then **Deploy**.
6. Copy the web app URL and [make the iPhone shortcut](#make-the-shortcut).
7. In the sheet, check the time zone under **File > Settings**.

**Keep the URL private.** Anyone who has it can add entries.

The settings mean the same as in [`habitrc.example`](habitrc.example), but
nothing checks them for mistakes here. Give each habit its own `id`, using only
a-z, 0-9 and hyphens, and don't use `daily` or `dashboard`.

To change your habits, edit `Habits.gs` and run `setup` again. Then choose
**Deploy > Manage deployments**, edit your deployment, set the version to **New
version** and deploy. The URL stays the same.

## Log from a laptop

```bash
habits log snus                          # the default value
habits log snus 4
habits log screen-time 190 2026-12-31    # fill in a past day
habits open                              # open the sheet
```

On a second laptop, install the command and run `habits connect <url>` instead of
`init`.

## Log from an iPhone

Make one shortcut per habit. You need your web app URL, which `habits init`
printed. To see it again:

```bash
node -p 'require(process.env.HOME + "/.config/habits/state.json").url'
```

Send it to your phone somewhere private. It ends in `/exec`, and you need all of
it.

### Make the shortcut

1. Open **Shortcuts** and tap **+**.
2. Tap **Add Action** and choose **Get Contents of URL**.
3. Tap **URL** and paste your web app URL.
4. Tap the arrow on the action to show more options.
5. Set **Method** to **POST** and **Request Body** to **Form**.
6. Tap **Add new field > Text**. Enter `habit` as the key and your habit's ID,
   such as `snus`, as the text. Both are lowercase, so check your iPhone hasn't
   capitalised them.
7. Add a second action, **Show Notification**. It should show
   **Contents of URL**.
8. Tap the name at the top, choose **Rename** and name it after the habit.
9. Tap the play button to test it, and allow the connection to
   `script.google.com` if asked. You should see a reply starting "Logged".

The test adds a real entry, so delete that row from the habit's tab.

To log something other than the default, add a second field with the key `value`.
To be asked each time, put **Ask for Input** (number) before step 2 and use its
answer as the `value`.

### Add it to the Home Screen

Tap the shortcut's name, then **Add to Home Screen > Add**.

### Run it by tapping the back of the phone

Back Tap needs an iPhone 8 or later.

1. Open **Settings > Accessibility > Touch > Back Tap**.
2. Tap **Double Tap**.
3. Scroll to **Shortcuts** and choose your shortcut.

Tap twice on the back of the phone. The notification confirms the entry. If it
fires by accident, set **Double Tap** to **None** and use **Triple Tap** instead.

## Change your habits

1. Edit `~/.habitrc`.
2. `habits push`
3. Run `setup` in the editor that opens.

Run `push` from the computer you ran `init` on. Logged rows are never rewritten.
To fix a mistake, edit or delete the row in the habit's tab.

## Tests

```bash
npm test
```
