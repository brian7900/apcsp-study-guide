# AP CSP Study Guide: Teacher Guide

An interactive study guide for AP Computer Science Principles, with lessons, quizzes, practice tests, FRQ practice, flashcards, a glossary, a cheat sheet and printable summary sheets. It's a plain website (HTML, CSS and JavaScript) hosted free on GitHub Pages.

**You never need to touch the code.** Everything students see comes from the text files in the `content` folder. Change a file, publish it, and the site updates.

**Privacy:** students' progress (belts, missed questions, FRQ drafts) is saved only in their own browser. There are no logins or accounts, nothing is sent anywhere, and the site makes no requests to other websites. Students can wipe their progress with the **Reset my progress** button at the bottom of every page.

---

## How the content is organized

```
content/
  site.yml              ← site title and the list of units
  assessments.yml       ← upcoming tests: what each covers, its date and format
  cheatsheet.yml        ← the JavaScript / AP pseudocode cheat sheet
  units/
    unit-4/
      unit.yml          ← overview, objectives, lesson list, print sheet
      lessons/
        4.4-if-statements.yml   ← one file per lesson page
      review.yml        ← the unit review quiz
      frq.yml           ← FRQ practice (optional)
```

The files are written in **YAML**, which is just text with indentation. Three rules cover almost everything:

1. **Indentation matters.** Use spaces, never tabs, and line things up exactly like the lines around them.
2. **Text with a colon followed by a space (`: `) or a `#` needs quotes:** `prompt: "Which is true: A or B?"`
3. **Several lines of text or code** go after `|` on the next lines, indented:
   ```yaml
   code: |
     var x = 5;
     println(x);
   ```

Inside text, you can use `**bold**`, `` `code` `` and bullet lists with `- `.

If a file has a typo, the site shows a red box at the top naming the file and the line, and the rest of the site keeps working.

---

## Add a quiz question

Open the lesson file (for example `content/units/unit-4/lessons/4.4-if-statements.yml`), scroll to `quiz:`, and copy an existing question. Then change it. Here's a complete one:

```yaml
  - id: u4.l4.q8
    difficulty: application
    type: single
    lang: js
    prompt: What is printed when this code runs?
    code: |
      var temp = 78;
      if (temp > 75) {
          println("warm");
      } else {
          println("cool");
      }
    choices:
      A: { text: "warm", why: "Correct. 78 > 75 is true, so the if block runs." }
      B: { text: "cool", why: "The else runs only when the condition is false." }
      C: { text: "warm cool", why: "Exactly one block of an if/else runs." }
      D: { text: "Nothing", why: "One of the two blocks always runs." }
    answer: A
```

What each line means:

| Field | What to put |
|---|---|
| `id` | A name no other question uses. The pattern is `u` + unit, `.l` + lesson, `.q` + number. |
| `difficulty` | `recall`, `application` or `analysis` |
| `type` | `single` (one answer) or `selectTwo` (students pick two; write `answer: [A, C]`) |
| `lang` | The question's code style, which the practice test filters on: `js`, `ap` (AP pseudocode), `karel`, `robot` (AP robot) or `none` |
| `prompt` | The question |
| `code` | Optional code shown above the choices |
| `inputs` | Optional, for programs that read input: `inputs: ["5", "Sam"]` |
| `world` | Optional Karel or robot grid (see below) |
| `choices` | Exactly four, A to D. Each has the choice (`text`, `code`, `out` for printed output, or `world`) and a `why` that explains why it's right or wrong. |
| `answer` | The correct letter |

The question automatically gets the lesson's unit, Big Idea and CED topic. To override them, add `unit:`, `bigIdea:` (`CRD`, `DAT`, `AAP`, `CSN` or `IOC`) or `ced:`.

**Karel and robot worlds** are drawn from text. Each square is separated by a space:

- `.` an open square
- `#` a blocked square (or wall)
- `*` a gray target square
- a number for that many tennis balls
- `>` `<` `^` `v` for Karel or the robot facing east, west, north or south. Add a number when Karel is standing on balls (`>2`), or `*` when the robot is on the gray square (`^*`).

```yaml
    world: |
      . . . *
      > . # .
```

**Check yourself** questions (under `check:` in a lesson) work the same way but need only `id`, `prompt`, `choices` (two or three) and `answer`. They aren't scored.

---

## Add a lesson

1. In the unit's `lessons` folder, copy a lesson file and rename it, for example `4.11-new-topic.yml`.
2. Edit its `id`, `number`, `title`, `blurb`, `summary`, `terms`, `examples`, `misconceptions`, `check` and `quiz`. Each lesson quiz needs 5 to 10 questions.
3. Open the unit's `unit.yml` and add the file name under `lessons:`, where you want it to appear.

Terms you add under `terms:` show up automatically in the glossary and the flashcards.

## Add a unit

1. Copy a whole unit folder, for example `content/units/unit-4`, and rename it `unit-6`.
2. Edit `unit.yml` (overview, objectives, lesson list, print sheet), the lesson files, `review.yml` and, if you want FRQs, `frq.yml`. Delete what you don't need.
3. In `content/site.yml`, add the unit:
   ```yaml
     - id: 6
       title: Lists
       folder: unit-6
       ready: true
   ```
   While you're still writing it, use `ready: false`: the unit shows as "Coming soon."

## Add an FRQ

Open the unit's `frq.yml` and copy an existing FRQ. Each one has a `scenario` and `task`, optional `starter` code, `runs` (sample runs, where a line starting with `> ` is what the user types), a `hint`, a `rubric` and a `sample` answer. Each rubric part lists its point levels from full points down to 0. The unit's `unit.yml` needs the line `frq: frq.yml`.

---

## Set up a review set for a new test

Open `content/assessments.yml`. Each test has a short name (like `semester-1`) and says what it covers:

```yaml
current: unit-6-test

assessments:
  unit-6-test:
    title: Unit 6 Test
    date: 2027-02-10
    covers:
      units: [6]
```

- `current` is the test the home page counts down to and the practice test uses by default.
- `covers` can list `units: [1, 2]`, specific `lessons: ["4.4", "4.9"]`, Big Ideas `bigIdeas: [AAP, DAT]`, or CED topics `ced: ["3.8"]`. A question is included if it matches any of them.
- To leave one question out of a test, add `exclude: [unit-6-test]` to that question.
- Old tests can stay in the file. Upcoming ones appear under "Coming up later" on the Test info page.

## Update the Test info page

That page is built from the same entry in `assessments.yml`:

```yaml
  semester-1:
    title: Semester Assessment
    date: 2026-12-14
    summary: Covers Units 1 to 5...
    format: |
      - About 40–50 multiple-choice questions
      - 1 free-response question (FRQ)
    notes: |
      - No calculators.
    covers:
      units: [1, 2, 3, 4, 5]
```

Write the date as year-month-day. The countdown on the home page updates itself every day.

## Update the cheat sheet

Edit `content/cheatsheet.yml`. Each row is `{ js: "...", ap: "...", note: "..." }`. Leave `js` or `ap` as `""` when there's no match.

---

## Publish changes

**On the GitHub website (no software needed):**

1. Go to your repository and click into the file you want to change, for example `content/assessments.yml`.
2. Click the pencil icon (**Edit this file**).
3. Make your change, then click **Commit changes…** and **Commit changes** again.
4. Wait a minute or two. GitHub Pages rebuilds the site automatically. Refresh the site to see the change (use a hard refresh if it doesn't appear: Ctrl+Shift+R on Windows, Cmd+Shift+R on a Mac).

To add a new file, go to the folder and click **Add file → Create new file** (or **Upload files**).

**With GitHub Desktop:** edit the files on your computer, write a short summary, click **Commit to main**, then **Push origin**.

## Check your work

Every time you commit a change, GitHub runs the content checker automatically (the **Check content** workflow). A green check mark next to your commit means everything passed. A red X means a file has a problem: click the X, then **Details**, to see which file and question, and why. GitHub also emails you when a check fails.

If you have Node.js installed, you can run the same check on your own computer. Open a terminal in the repository folder and run:

```
node tools/verify.mjs
```

It checks every content file for missing fields, runs every code question to confirm the answer key matches what the code really prints (JavaScript, AP pseudocode, Karel and the AP robot), runs every FRQ sample answer against its sample runs, and warns if one answer letter is used too often. To preview the site on your computer, run `python3 -m http.server` in the folder and open http://localhost:8000.

---

## Credits

- Fonts: [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) (Braille Institute) and JetBrains Mono, both under the SIL Open Font License (`assets/fonts`).
- Libraries: [js-yaml](https://github.com/nodeca/js-yaml) and [marked](https://github.com/markedjs/marked), both MIT licensed (`assets/vendor`).
- All lessons and questions are original. They aren't copied from College Board, AP Classroom or textbook materials.
