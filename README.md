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
- Node 22 or later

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

Make one shortcut per habit in the Shortcuts app:

1. **Get Contents of URL**: your URL, method **POST**, form field `habit` with the
   habit's ID. Add a `value` field unless you want the default.
2. **Show Notification**: the result of step 1.

To be asked for the value each time, put **Ask for Input** (number) first and use
its answer as `value`.

Add shortcuts to your Home Screen, or set one under
**Settings > Accessibility > Touch > Back Tap**.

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
