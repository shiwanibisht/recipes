# Our recipes

The recipes we cook again, with the changes we make. Each recipe page has a
shopping list you can tick off while you shop. Tap **Add to this week** on the
recipes you're making, and the **This week** page shows all their shopping lists
together, one per recipe. Everything is saved in your own browser only: each
recipe's ticks (and its place in the week) clear 4 days after you start, or
when you tap **Start new week**.

## Editing a recipe

Every recipe is one file in [`recipes/`](recipes/). Edit it on GitHub, commit, and
the site rebuilds by itself in about a minute.

```yaml
title: West African Peanut Stew
category: Dinner            # Dinner | Brunch & lunch | Drinks & snacks | Dessert
meatless: true              # true or false: drives the Meat / Meatless filter (fish counts as meat; chicken broth on its own does not)
source: { name: Budget Bytes, url: "https://www.budgetbytes.com/african-peanut-stew-vegan/" }
saved_copy: "https://drive.google.com/file/d/…/view"   # optional: links here instead of the url
serves: 6                   # optional, at 1×
default_scale: 1.5          # optional: our usual batch size
scale_note: 1.5× fits the red Dutch oven.
ingredients:
  - section: Produce
    items:
      - 1 lb sweet potatoes
      - 1/2 bunch collard greens | Kale or spinach work too     # text after " | " is a note
      - item: 6 cups vegetable broth                              # long form for extras:
        note: We tried chicken stock
        changed: true        # green dot: we change this from the original
        scale: 3             # multiply this line (e.g. 3× sauce)
notes:                       # "Our changes"
  - We make 1.5×.
questions:                   # "Still figuring out"
  - Chicken stock instead of broth?
method:
  - Short steps, in our own words.
```

- Amounts at the start of a line (`1`, `1/2`, `1 1/2`, `½`, `2-3`) scale with the
  batch-size buttons. Lines with no amount ("salt, to taste") don't scale.
- To add a recipe, copy any file in `recipes/`, rename it (the file name becomes
  the page address) and edit it.
- Recipes we want to try live in [`to-try.yml`](to-try.yml).

## Building and testing locally (optional)

```sh
npm install
npm run build        # writes the site to _site/
npm run test:unit    # checks every recipe file and the build (a few seconds)
npx playwright install chromium   # once
npm run test:e2e     # browser tests: shopping list, batch sizes, This week, home page
```

## Deploys

`.github/workflows/pages.yml` runs on every push to `main`:

1. **Tests** – recipe-file checks, then browser tests on a phone-sized screen.
2. **Build and deploy** – only if every test passed.

If a test fails, the live site stays as it was. The failed run on the Actions tab
says which recipe or feature broke (for example a typo like `notes:` inside an
ingredient, or an unknown category). Pull requests run the tests without deploying.
