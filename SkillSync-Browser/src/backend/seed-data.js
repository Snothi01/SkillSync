// Static reference data for the sample dataset.
// [slug, name, category, hours, summary, docsUrl, practiceTitle, buildTitle, prereqs]
export const SKILLS = [
  ['html', 'HTML', 'frontend', 14, 'Structure pages with semantic elements, forms and media.', 'https://developer.mozilla.org/en-US/docs/Web/HTML', 'Rebuild a recipe page using only semantic tags', 'Mini project: a personal profile page', []],
  ['css', 'CSS', 'frontend', 30, 'Layout, spacing, responsive design and visual polish.', 'https://developer.mozilla.org/en-US/docs/Web/CSS', 'Flexbox and Grid layout drills', 'Mini project: a responsive landing page', ['html']],
  ['javascript', 'JavaScript', 'language', 50, 'The language of the browser: logic, DOM, async code.', 'https://javascript.info', 'Solve 15 array and string exercises', 'Mini project: a to-do app with local storage', ['html']],
  ['typescript', 'TypeScript', 'language', 24, 'Add types to JavaScript to catch bugs before they ship.', 'https://www.typescriptlang.org/docs/', 'Convert a small JavaScript file to TypeScript', 'Mini project: a typed API client', ['javascript']],
  ['react', 'React', 'frontend', 40, 'Build interfaces from components and state.', 'https://react.dev/learn', 'Complete the interactive tutorial challenges', 'Mini project: a searchable movie list', ['javascript', 'css']],
  ['tailwind', 'Tailwind CSS', 'frontend', 10, 'Style quickly with utility classes and design tokens.', 'https://tailwindcss.com/docs', 'Re-style an existing page with utilities', 'Mini project: a pricing section with dark mode', ['css']],
  ['git', 'Git', 'practice', 12, 'Track changes, branch, review and collaborate.', 'https://git-scm.com/book/en/v2', 'Resolve three merge conflicts on purpose', 'Mini project: open a pull request on a public repo', []],
  ['accessibility', 'Accessibility', 'frontend', 14, 'Make interfaces usable with keyboards and screen readers.', 'https://web.dev/learn/accessibility', 'Audit a page with a screen reader', 'Mini project: fix five accessibility issues in a site', ['html']],
  ['testing', 'Software testing', 'practice', 20, 'Unit, integration and exploratory testing habits.', 'https://testing-library.com/docs/', 'Write tests for three existing functions', 'Mini project: a test plan and suite for a small app', []],
  ['node', 'Node.js', 'backend', 28, 'Run JavaScript on the server: modules, files and processes.', 'https://nodejs.org/en/learn', 'Write a command-line tool that reads files', 'Mini project: a notes CLI', ['javascript']],
  ['express', 'Express', 'backend', 16, 'Routes, middleware and request handling for web servers.', 'https://expressjs.com/', 'Add validation middleware to three routes', 'Mini project: a bookmarks API', ['node']],
  ['rest-apis', 'REST APIs', 'backend', 18, 'Design and consume HTTP APIs with clear resources and status codes.', 'https://restfulapi.net/', 'Call a public API and handle every error status', 'Mini project: a weather dashboard from a public API', []],
  ['sql', 'SQL', 'data', 30, 'Query, join and aggregate relational data.', 'https://sqlbolt.com', 'Finish all SQLBolt lessons', 'Mini project: report queries for a shop database', []],
  ['postgresql', 'PostgreSQL', 'data', 20, 'Design schemas, indexes and transactions in a production database.', 'https://www.postgresql.org/docs/current/tutorial.html', 'Add indexes and compare query plans', 'Mini project: a normalised schema for a booking system', ['sql']],
  ['python', 'Python', 'language', 40, 'A readable general-purpose language for scripts, data and servers.', 'https://docs.python.org/3/tutorial/', 'Solve 15 exercises on lists and dictionaries', 'Mini project: a file organiser script', []],
  ['java', 'Java', 'language', 60, 'Typed, object-oriented language used across enterprise systems.', 'https://dev.java/learn/', 'Model a library system with classes', 'Mini project: a console banking app', []],
  ['docker', 'Docker', 'devops', 16, 'Package apps and their dependencies into containers.', 'https://docs.docker.com/get-started/', 'Containerise an app you already built', 'Mini project: a multi-container app with Compose', ['linux']],
  ['linux', 'Linux', 'devops', 24, 'Shell, permissions, processes and troubleshooting.', 'https://linuxjourney.com', 'Complete the Linux Journey fundamentals', 'Mini project: a backup script with cron', []],
  ['ci-cd', 'CI/CD', 'devops', 16, 'Automate builds, tests and deployments.', 'https://docs.github.com/en/actions', 'Add a test workflow to a repo', 'Mini project: auto-deploy a static site on push', ['git']],
  ['aws', 'AWS', 'devops', 32, 'Core cloud services: compute, storage, networking and IAM.', 'https://aws.amazon.com/getting-started/', 'Follow three beginner hands-on tutorials', 'Mini project: host a site on S3 with HTTPS', ['linux']],
  ['kubernetes', 'Kubernetes', 'devops', 30, 'Run and scale containers across a cluster.', 'https://kubernetes.io/docs/tutorials/kubernetes-basics/', 'Complete the Kubernetes basics tutorial', 'Mini project: deploy an app with a service and a rollout', ['docker']],
  ['pandas', 'pandas', 'data', 24, 'Clean, reshape and analyse tables in Python.', 'https://pandas.pydata.org/docs/getting_started/index.html', 'Clean a messy CSV end to end', 'Mini project: sales analysis notebook', ['python']],
  ['statistics', 'Statistics', 'data', 30, 'Distributions, sampling and testing claims with data.', 'https://www.khanacademy.org/math/statistics-probability', 'Work through the descriptive statistics unit', 'Mini project: an A/B test write-up', []],
  ['data-viz', 'Data visualisation', 'data', 16, 'Choose the right chart and tell the story in the data.', 'https://www.data-to-viz.com', 'Redraw three misleading charts honestly', 'Mini project: an interactive dashboard', []],
  ['machine-learning', 'Machine learning', 'data', 50, 'Train, evaluate and tune predictive models.', 'https://scikit-learn.org/stable/user_guide.html', 'Train and compare three classifiers', 'Mini project: a churn prediction model', ['python', 'statistics']],
  ['excel', 'Excel', 'data', 14, 'Formulas, pivot tables and quick analysis.', 'https://support.microsoft.com/en-us/excel', 'Build a budget with lookups and pivots', 'Mini project: a monthly reporting workbook', []],
  ['agile', 'Agile', 'practice', 8, 'Work in sprints, estimate and communicate progress.', 'https://agilemanifesto.org', 'Write user stories for a feature you want', 'Mini project: run a one-week sprint on a side project', []],
  ['system-design', 'System design', 'backend', 30, 'Plan systems that scale: caching, queues and trade-offs.', 'https://github.com/donnemartin/system-design-primer', 'Sketch the design for a URL shortener', 'Mini project: write a design doc for a chat app', ['rest-apis', 'sql']],
  ['figma', 'Figma', 'practice', 16, 'Design interfaces, prototypes and component libraries.', 'https://help.figma.com/hc/en-us', 'Recreate a favourite app screen', 'Mini project: a clickable three-screen prototype', []],
  ['ux-research', 'UX research', 'practice', 20, 'Interviews, usability tests and turning findings into decisions.', 'https://www.nngroup.com/articles/', 'Run a five-person usability test', 'Mini project: a research summary with recommendations', []],
  ['playwright', 'Playwright', 'practice', 14, 'Automate end-to-end browser tests.', 'https://playwright.dev/docs/intro', 'Automate a login and checkout flow', 'Mini project: an end-to-end suite in CI', ['testing', 'javascript']],
  ['postman', 'Postman', 'practice', 8, 'Explore and test APIs with collections and assertions.', 'https://learning.postman.com', 'Build a collection with environment variables', 'Mini project: automated API checks for a public API', ['rest-apis']],
];

// [slug, title, summary, {skillSlug: probability}, yearly salary range (ZAR thousands), postings]
export const ROLES = [
  ['frontend-developer', 'Frontend developer', 'Build the screens people use: fast, accessible and polished.',
    { html: .95, css: .95, javascript: .98, react: .8, typescript: .6, git: .7, tailwind: .35, accessibility: .4, testing: .4, 'rest-apis': .5, agile: .35, figma: .15, node: .15 }, [300, 700], 52],
  ['backend-developer', 'Backend developer', 'Build the services, data and APIs behind the product.',
    { javascript: .5, node: .55, express: .4, python: .4, java: .35, sql: .85, postgresql: .5, 'rest-apis': .9, docker: .5, git: .75, testing: .5, aws: .35, 'ci-cd': .35, linux: .3, 'system-design': .25 }, [330, 800], 48],
  ['full-stack-developer', 'Full stack developer', 'Own features from the database to the browser.',
    { html: .7, css: .7, javascript: .95, typescript: .6, react: .65, node: .6, express: .35, sql: .7, postgresql: .35, 'rest-apis': .8, git: .8, docker: .35, testing: .45, agile: .4, aws: .25 }, [320, 750], 56],
  ['data-analyst', 'Data analyst', 'Turn raw numbers into answers people can act on.',
    { sql: .95, python: .6, pandas: .5, statistics: .55, 'data-viz': .75, excel: .6, git: .2, agile: .2 }, [260, 560], 44],
  ['data-scientist', 'Data scientist', 'Model data to predict, classify and explain.',
    { python: .95, pandas: .7, statistics: .7, 'machine-learning': .8, sql: .6, 'data-viz': .45, git: .4, docker: .2 }, [380, 850], 34],
  ['devops-engineer', 'DevOps engineer', 'Keep software building, shipping and running reliably.',
    { linux: .85, docker: .85, kubernetes: .6, 'ci-cd': .85, aws: .7, git: .8, python: .35 }, [380, 850], 40],
  ['qa-engineer', 'QA engineer', 'Find problems early and prove releases are safe.',
    { testing: .85, playwright: .45, postman: .5, sql: .4, git: .45, agile: .6, javascript: .35, python: .25, 'ci-cd': .25, 'rest-apis': .45 }, [220, 520], 36],
  ['ui-ux-designer', 'UI/UX designer', 'Shape how a product looks, feels and flows.',
    { figma: .9, 'ux-research': .7, accessibility: .55, html: .3, css: .3, agile: .3 }, [250, 600], 30],
];

export const COMPANIES = ['Northwind Labs', 'Kestrel Systems', 'Tidepool Digital', 'Brightpath', 'Cobalt & Co', 'Lumen Works', 'Harbour Tech', 'Fernhill Studio', 'Quarry Data', 'Orbit Retail', 'Savanna Pay', 'Meridian Health', 'Ironbark Software', 'Pixelfold'];
export const LOCATIONS = [['Cape Town', 0], ['Johannesburg', 0], ['Pretoria', 0], ['Durban', 0], ['London', 0], ['Berlin', 0], ['Remote', 1]];
export const LEVEL_PREFIX = ['Junior', 'Junior', 'Graduate', '', '', 'Intermediate'];
