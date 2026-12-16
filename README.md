# Christmas Jeopardy

A Jeopardy-style trivia game for the office Christmas party. It runs in the browser, needs no installation, and is built to be shown on a projector while one person hosts.

- **Two boards:** Round 1 (100–500 points) and Round 2 (200–1000), each with 6 categories × 5 clues, plus Final Jeopardy. Switch with **Round 1 | Round 2** in the top bar.
- **Jeopardy style:** each tile shows a clue, and teams answer in the form of a question ("What is…?"). Click a tile and the clue zooms out of it, like on TV, then **Show answer**. Going back shrinks the card into its tile, and played tiles go dark. (The zoom is skipped if the computer is set to reduce motion.)
- **Scoreboard:** add as many teams as you like along the bottom. Use **+** / **−** to add or take away 100 points, or click a score and type a new number. The team in front is marked **Leading**.
- **Saves itself:** scores, played tiles and the current round are kept in the browser, so a refresh or a closed tab doesn't lose the game.

## Hosting it on GitHub Pages

1. Commit and push this repository (in GitHub Desktop: **Commit to main**, then **Push origin**).
2. On GitHub, open the repository's **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
4. After a minute or two the game is live at <https://not-newt.github.io/ChristmasJeopardy/>.

GitHub Pages is free for public repositories. For a private repository it needs a paid GitHub plan. Note that in a public repository anyone can read the answers in `data/questions.json`, so don't share the repository link with players before the party.

## Running the game

| To do this | Do this |
| --- | --- |
| Add a team | Type a name under **Teams** and press **Add team** (or Enter). A blank name becomes "Team 1", "Team 2"… |
| Rename a team | Click its name, type, press Enter. Esc cancels. |
| Change a score | **+** / **−** for ±100, or click the score, type a number (e.g. `1200` or `-300`), press Enter. Esc cancels. |
| Remove a team | Click the **×** in the corner of its card. |
| Switch boards | **Round 1** / **Round 2** in the top bar. Each board remembers its own played tiles. |
| Show a clue | Click a tile. |
| Show the answer | **Show answer**, or press Space / → |
| Back to the board | **Back to board**, or press Esc |
| Undo a mis-click | **Opened by mistake? Put it back on the board** |
| Final Jeopardy | **Final Jeopardy** in the top bar shows the category first, then the clue, then the answer. Teams wager, so type their new totals into the scores. |
| Start over | **Reset game** puts every clue back on both boards, returns to Round 1 and sets every score to 0. Teams are kept. |

The scoreboard stays usable while a clue is open, so you can award points before going back to the board. Clicking **+** or **−** doesn't take keyboard focus, so Space and → keep controlling the clue. A presentation clicker works too: → / Page Down shows the answer, then goes back to the board.

**Tip:** open the game once before the party on the computer you'll present from, and press **Reset game** if you tried it out beforehand. Scores are saved in that browser on that computer.

## Changing the clues

Everything is in [`data/questions.json`](data/questions.json). It holds a list of `boards`. Each board has a `name` (shown on the switch) and `categories`. Each category has a `name` and a list of `clues`, and each clue has a `value`, the `clue` shown on screen and the `answer`:

```json
{
  "title": "Christmas Jeopardy",
  "boards": [
    {
      "name": "Round 1",
      "categories": [
        {
          "name": "Geography",
          "clues": [
            { "value": 100, "clue": "The largest and deepest of Earth's oceans.", "answer": "What is the Pacific Ocean?" }
          ]
        }
      ]
    }
  ],
  "final": { "category": "…", "clue": "…", "answer": "What is …?" }
}
```

You can have any number of boards, categories and clues; the board and the switch adjust, and the switch hides itself if there's only one board. `final` is optional: leave it out to hide the Final Jeopardy button. If the file has a mistake, the game names the broken clue (e.g. "Board 2, category 3, clue 4 needs a "clue"") instead of loading, and `npm test` checks it too.

## Running it on your own computer

Opening `index.html` by double-clicking won't work, because browsers block the game's scripts on `file://` pages. Serve the folder instead, for example with Python:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>. This is also a good backup if the venue's Wi-Fi is unreliable.

## Design

Colours come from the Berrys Christmas palette (`#121a16`, `#1f3325`, `#36593b`, `#80193b`, `#cc2944`, `#ffb3bf`). Only text/background pairs with a WCAG contrast ratio of at least 4.5:1 are used for text; the ratios are noted in `css/styles.css`.

Fonts are [Instrument Serif](https://github.com/Instrument/instrument-serif) (title, point values, Final Jeopardy category) and [Instrument Sans](https://github.com/Instrument/instrument-sans) (everything else). Both are self-hosted in `fonts/` as Latin-only WOFF2 files under the SIL Open Font License; see [`fonts/OFL.txt`](fonts/OFL.txt).

## Development

The game is plain HTML, CSS and JavaScript modules, with no build step and no dependencies.

```text
index.html            page layout
css/styles.css        all styling
data/questions.json   boards, categories, clues and answers
fonts/                Instrument Serif and Sans (OFL)
js/
  main.js             entry point: wires everything together
  config.js           settings (question file, points per +/− click)
  state.js            pure game logic: teams, scores, played clues, current board
  store.js            holds the state and notifies the UI of changes
  storage.js          saves and restores the game in localStorage
  questions.js        loads and validates questions.json
  layout.js           evens out the scoreboard rows
  ui/                 board, round switch, clue panel and scoreboard rendering
tests/                unit tests (Node's built-in test runner)
```

The game logic in `state.js` is pure (no DOM, no mutation), so it is unit-tested directly. The UI modules only render state and forward clicks to it. Team names are always inserted as text, never as HTML.

To run the tests (requires [Node.js](https://nodejs.org/) 20 or later):

```powershell
npm test
```

GitHub Actions runs the same tests on every push and pull request (`.github/workflows/test.yml`).

To change how many points **+** / **−** award, edit `SCORE_STEP` in `js/config.js`.
