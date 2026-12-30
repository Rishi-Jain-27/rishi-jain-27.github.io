# Rishi Jain

[Personal website](https://rishi-jain-27.github.io/) with project write-ups, interactive machine learning notes, a résumé, and a downloadable CV. Built with Jekyll and hosted on GitHub Pages.

## Local development

Use the Ruby version in [`.ruby-version`](.ruby-version) and Bundler.

```sh
bundle install
bundle exec jekyll serve
```

Open [localhost:4000](http://localhost:4000). Restart the server after editing `_config.yml`.

## Editing the site

- Add writing under `_posts/YYYY-MM-DD-slug.md`. Use `layout: post`, a title, author, date, and category. Set `math: true` for MathJax or `project_url` for a project link.
- Edit the homepage stack in [`_data/stack.yml`](_data/stack.yml) and contact links in [`_config.yml`](_config.yml).
- Shared templates live in `_layouts/` and `_includes/`. Styles live in `css/main.scss`. Interactive figures pair markup in `_includes/viz/` with JavaScript modules in `js/viz/`.
- Update `cv.md` and `cv.tex` together. Run `pdflatex -halt-on-error cv.tex` twice, review `cv.pdf`, and include the PDF in the change. The résumé at `/resume/` uses `resume.md`.

## Build checks

```sh
JEKYLL_ENV=production bundle exec jekyll build --strict_front_matter
git diff --check
```

Jekyll renders the search index into `_site/js/navigation.js`. To check the generated JavaScript with Node.js, run the following after building.

```sh
for file in _site/js/*.js _site/js/viz/*.js; do node --check "$file" || exit 1; done
```

The site originally used [Centrarium](https://github.com/bencentra/centrarium). See [LICENSE.md](LICENSE.md) for attribution.
