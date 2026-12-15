# Recipe site: instructions for Claude

This repo builds https://shiwanibisht.github.io/recipes/ : the recipes we (Shiwani and her husband)
cook again, with the changes we make. Each recipe page is mainly a shopping list you tick off.
Read README.md for the recipe file format. These rules come from decisions we've already made.

## Weekly inbox run

Requests live in the Google Doc **Recipe site inbox**
(id `1ywBg7CulCbKYlic4AOWK87qOBqUYZucS2RiyE6jfwdA`). Under the **Requests** heading, each request is a
Heading 3 starting with `Add:`, `Update:`, `Remove:` or `To try:`, followed by free-form notes.

1. Read the doc. Skip the example and any request that already has a `✅ Done` line under it.
   A request with a `⚠️ Needs info` line is skipped too, unless the person deleted that line.
2. For each open request, make the change in `recipes/` (or `to-try.yml`). Use the notes as written;
   don't invent amounts, servings or changes. If something essential is missing (servings, or an
   ingredient list for a site you can't open), don't guess: leave that recipe out and mark it ⚠️.
3. Run `npm ci`, `npm run test:unit`, then the browser tests (`npx playwright install chromium`
   if needed, then `npm run test:e2e`; set CHROME_PATH if a system Chrome is present). Fix
   anything your change broke. Never weaken or delete a test to make it pass.
4. Commit with a message listing the recipes changed, then push to `main`. The GitHub Actions
   workflow tests again and deploys only if everything passes; check the run finished green and
   re-run a failed `deploy` job once if it failed on GitHub's side ("try again later").
5. Under each request you handled, add one line: `✅ Done (Mon D, YYYY)` with a link to the
   recipe page, or `⚠️ Needs info (Mon D, YYYY): <what's missing>`. Edit only those status
   lines: never delete or rewrite the person's text.
6. Report a short summary: what was added/changed/removed, what needs info, and the deploy result.
   If there were no open requests, say so and change nothing.

## Recipe rules

- **One YAML file per recipe** in `recipes/`, named lowercase-with-dashes. Every file needs
  `title`, `category` (Dinner | Brunch & lunch | Drinks & snacks | Dessert), `meatless`, and
  ingredients grouped into store sections (Produce, Meat, Dairy & eggs, Pantry & cans,
  Check the pantry, …).
- **meatless**: `false` if it has meat, poultry or fish (fish counts as meat). Chicken broth or
  bouillon on its own does **not** make a recipe meat. Optional toppings like "pepperoni, next time" don't either.
- **Servings**: always set `serves` to what the original makes at 1× (use the low end of a range and
  say the range in `scale_note`). Set `serves_unit` for things like cookies or bars. Use
  `serves: false` only for our own recipes where we said to skip it. Set `default_scale` when we
  say we usually make 1.5×, 2×, etc.
- **Our changes**: put the changed amount in the shopping list with `changed: true` and a short
  note (e.g. "Half of the original 2 packages"), and also list the change in `notes`. Leave out
  ingredients we skip, and say so in `notes`. Unanswered questions go in `questions`, word for word.
- **Shopping list lines**: combine an ingredient used in two parts of a recipe into one line with
  the split in the note ("4 tsp dark soy sauce | 1 tsp for the chicken, 1 Tbsp for the sauce").
  Turn juice amounts into whole fruit ("2 limes | For 3 Tbsp juice"). Don't list water.
  Per-line multipliers (`scale: 3`) are for sauces we make extra of.
- **Method**: short steps in your own words. Never copy the source's text, intro or photos. If we
  give no steps and you can't open the source, use `method_note` to point to the original.
- **Links**: `source` = the original web page. If we saved a Drive PDF, put it in `saved_copy`
  (those PDFs are private to us; the page shows "Source · our saved copy"). Link NYT recipes to
  cooking.nytimes.com, never to archive copies.
- **Sites you can't fetch** (Allrecipes, Serious Eats, NYT Cooking, Bon Appétit, Martha Stewart):
  don't work around the block with copies on other sites. Use what we pasted, or mark ⚠️.
- Keep the tests passing; add a test when you add a feature.

## Site features (don't break)

Batch-size buttons that rescale amounts and servings; ticks saved per recipe in the browser for
4 days; "Add to this week" and the This week page (one list per recipe, Start new week); home page
search, category filter, Meat / Meatless filter, and In-this-week / Shopping tags.
