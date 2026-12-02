"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Clock3,
  Maximize,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Sidebar from "@/components/dashboard/Sidebar";
import RequireOnboarding from "@/components/auth/RequireOnboarding";

type Question = {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};

type SkillTopic = {
  name: string;
  questionIndexes: number[];
};

type Skill = {
  name: string;
  category: string;
  description: string;
  topics: SkillTopic[];
  questions: Question[];
};

type AttemptRecord = {
  skill: string;
  topic: string | null;
  level: string;
  score: number;
  total: number;
  answers: number[];
  completedAt: string;
};

const ATTEMPTS_STORAGE_KEY = "intervai-skill-practice-attempts";

const SKILLS: Skill[] = [
  {
    name: "JavaScript",
    category: "Programming",
    description: "Core language concepts, functions, and modern JavaScript.",
    topics: [{ name: "Types & scope", questionIndexes: [0, 1, 3] }, { name: "Arrays & async", questionIndexes: [2, 4] }],
    questions: [
      { prompt: "Which value is returned by `typeof null` in JavaScript?", options: ["null", "undefined", "object", "boolean"], answer: 2, explanation: "This is a longstanding JavaScript behavior: typeof null returns \"object\"." },
      { prompt: "Which declaration creates a block-scoped variable that can be reassigned?", options: ["const", "let", "static", "define"], answer: 1, explanation: "let is block-scoped and can be reassigned." },
      { prompt: "What does `Array.prototype.map()` return?", options: ["The original array", "A new transformed array", "A single value", "A boolean"], answer: 1, explanation: "map creates a new array from the return value of each callback." },
      { prompt: "Which operator checks both value and type equality?", options: ["==", "===", "=", "!="], answer: 1, explanation: "The strict equality operator === compares without type coercion." },
      { prompt: "What is a Promise used for?", options: ["Styling an element", "Representing an eventual async result", "Declaring a class", "Iterating an array"], answer: 1, explanation: "A Promise represents the eventual completion or failure of an asynchronous operation." },
    ],
  },
  {
    name: "React",
    category: "Frontend",
    description: "Components, props, state, and hooks.",
    topics: [{ name: "Components & props", questionIndexes: [0, 3, 4] }, { name: "Hooks & effects", questionIndexes: [1, 2] }],
    questions: [
      { prompt: "What is the primary purpose of a React key when rendering a list?", options: ["Apply CSS styles", "Help React identify items between renders", "Set item order", "Make an item clickable"], answer: 1, explanation: "Keys help React match list elements between renders for correct updates." },
      { prompt: "Which hook is used to store component state?", options: ["useMemo", "useEffect", "useState", "useRef"], answer: 2, explanation: "useState adds a state value and setter to a function component." },
      { prompt: "When does an effect with an empty dependency array normally run?", options: ["After every render", "After the component mounts", "Only when props change", "Before the first render"], answer: 1, explanation: "An effect with [] runs after the initial mount (and cleanup on unmount)." },
      { prompt: "How does a parent usually pass data to a child component?", options: ["Props", "State setters only", "CSS variables", "DOM events"], answer: 0, explanation: "Props are the standard way to pass data from a parent to a child." },
      { prompt: "What should a React state updater return?", options: ["The updated state value", "A DOM node", "A Promise always", "A CSS class"], answer: 0, explanation: "A state setter receives the next value or a function that calculates it." },
    ],
  },
  {
    name: "Python",
    category: "Programming",
    description: "Python fundamentals, collections, and functions.",
    topics: [{ name: "Types & collections", questionIndexes: [0, 1, 3] }, { name: "Functions & errors", questionIndexes: [2, 4] }],
    questions: [
      { prompt: "Which Python collection is ordered and immutable?", options: ["list", "set", "tuple", "dict"], answer: 2, explanation: "Tuples preserve order and cannot be changed after creation." },
      { prompt: "What does `len()` return for a list?", options: ["Its last index", "Its number of items", "Its memory size", "Its item type"], answer: 1, explanation: "len(sequence) returns the number of items in the sequence." },
      { prompt: "Which keyword begins a function definition?", options: ["func", "function", "def", "lambda"], answer: 2, explanation: "Python uses def to define a named function." },
      { prompt: "What is the result of `3 // 2`?", options: ["1.5", "1", "2", "0"], answer: 1, explanation: "The // operator performs floor division." },
      { prompt: "Which block handles an exception?", options: ["catch", "except", "finally", "rescue"], answer: 1, explanation: "Python uses try and except to handle exceptions." },
    ],
  },
  {
    name: "Angular",
    category: "Frontend",
    description: "Components, templates, dependency injection, and services.",
    topics: [{ name: "Components & templates", questionIndexes: [0, 2, 4] }, { name: "Services & injection", questionIndexes: [1, 3] }],
    questions: [
      { prompt: "Which decorator marks a class as an Angular component?", options: ["@NgModule", "@Component", "@Injectable", "@Directive"], answer: 1, explanation: "@Component supplies metadata that defines an Angular component." },
      { prompt: "What is a common purpose of an Angular service?", options: ["Share reusable logic or data", "Replace every component", "Style templates", "Compile TypeScript"], answer: 0, explanation: "Services encapsulate reusable logic and can be injected where needed." },
      { prompt: "Which syntax binds an event from a template?", options: ["[click]", "(click)", "{{click}}", "#click"], answer: 1, explanation: "Parentheses denote event binding in Angular templates." },
      { prompt: "What does dependency injection help Angular do?", options: ["Provide dependencies to classes", "Minify CSS", "Create routes automatically", "Convert HTML to JSON"], answer: 0, explanation: "Angular's injector provides configured dependencies to consumers." },
      { prompt: "Which file commonly declares an Angular application route?", options: ["app.routes.ts", "angular.lock", "routes.html", "main.css"], answer: 0, explanation: "Modern Angular projects commonly configure routes in app.routes.ts." },
    ],
  },
  {
    name: "SQL",
    category: "Data",
    description: "Queries, filtering, joins, and relational data.",
    topics: [{ name: "Queries & filtering", questionIndexes: [0, 2, 4] }, { name: "Joins & keys", questionIndexes: [1, 3] }],
    questions: [
      { prompt: "Which SQL clause filters rows before grouping?", options: ["HAVING", "WHERE", "ORDER BY", "LIMIT"], answer: 1, explanation: "WHERE filters individual rows before GROUP BY aggregation." },
      { prompt: "Which join returns matching rows from both tables?", options: ["INNER JOIN", "CROSS JOIN", "FULL JOIN", "SELF JOIN"], answer: 0, explanation: "INNER JOIN returns rows that satisfy the join condition in both tables." },
      { prompt: "Which function counts rows?", options: ["SUM(*)", "COUNT(*)", "TOTAL(*)", "ROWS(*)"], answer: 1, explanation: "COUNT(*) counts rows in the selected result set." },
      { prompt: "What does a primary key enforce?", options: ["Unique, non-null row identity", "Sorted results", "Encrypted values", "A relationship to every table"], answer: 0, explanation: "A primary key uniquely identifies each row and cannot be null." },
      { prompt: "Which clause sorts query results?", options: ["GROUP BY", "ORDER BY", "SORT", "ARRANGE"], answer: 1, explanation: "ORDER BY sorts the returned rows." },
    ],
  },
  {
    name: "Data Structures",
    category: "Computer Science",
    description: "Arrays, stacks, queues, trees, and algorithm basics.",
    topics: [{ name: "Search & complexity", questionIndexes: [1, 4] }, { name: "Trees & traversal", questionIndexes: [0, 2, 3] }],
    questions: [
      { prompt: "Which data structure follows last-in, first-out?", options: ["Queue", "Stack", "Heap", "Graph"], answer: 1, explanation: "A stack removes the most recently added item first." },
      { prompt: "What is the typical time complexity of binary search on a sorted array?", options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"], answer: 1, explanation: "Binary search halves the remaining search interval at each step." },
      { prompt: "Which traversal visits a binary search tree in sorted order?", options: ["Preorder", "Inorder", "Postorder", "Level order"], answer: 1, explanation: "Inorder traversal visits left subtree, node, then right subtree." },
      { prompt: "Which structure is commonly used for breadth-first search?", options: ["Stack", "Queue", "Set only", "Linked list only"], answer: 1, explanation: "A queue processes BFS nodes in first-in, first-out order." },
      { prompt: "What is the average lookup complexity of a hash table?", options: ["O(1)", "O(log n)", "O(n)", "O(n²)"], answer: 0, explanation: "Hash tables provide average constant-time lookup, assuming a good hash distribution." },
    ],
  },
  {
    name: "Node.js",
    category: "Backend",
    description: "Server-side JavaScript, modules, and asynchronous APIs.",
    topics: [{ name: "Runtime & async", questionIndexes: [0, 1, 4] }, { name: "Modules & tooling", questionIndexes: [2, 3] }],
    questions: [
      { prompt: "Which object commonly provides environment variables in Node.js?", options: ["process.env", "window.env", "node.config", "global.vars"], answer: 0, explanation: "Environment variables are available through process.env." },
      { prompt: "What is the Node.js event loop responsible for?", options: ["Scheduling async callbacks", "Compiling CSS", "Creating database schemas", "Rendering React components"], answer: 0, explanation: "The event loop coordinates asynchronous work and callback execution." },
      { prompt: "Which built-in module is commonly used to create an HTTP server?", options: ["path", "http", "crypto", "events"], answer: 1, explanation: "The built-in http module can create HTTP servers." },
      { prompt: "What does `npm install` usually do?", options: ["Install project dependencies", "Start a production server", "Format every file", "Create a Git commit"], answer: 0, explanation: "npm install installs dependencies declared by the project." },
      { prompt: "What does `await` do inside an async function?", options: ["Wait for a Promise's settled value", "Create a new thread", "Stop the event loop", "Convert a value to JSON"], answer: 0, explanation: "await pauses that async function until the Promise settles." },
    ],
  },
  {
    name: "Git & Version Control",
    category: "Tools",
    description: "Commits, branches, merges, and collaborative workflows.",
    topics: [{ name: "Commits & history", questionIndexes: [0, 1, 2] }, { name: "Branches & collaboration", questionIndexes: [3, 4] }],
    questions: [
      { prompt: "Which command creates a new Git branch and switches to it?", options: ["git branch --list", "git switch -c feature", "git merge feature", "git status -b"], answer: 1, explanation: "git switch -c creates and checks out a new branch." },
      { prompt: "What does `git commit` do?", options: ["Record staged changes", "Download remote branches", "Delete the repository", "Resolve every conflict"], answer: 0, explanation: "A commit records the currently staged changes in repository history." },
      { prompt: "Which command shows the working tree status?", options: ["git log", "git status", "git show", "git diff --cached"], answer: 1, explanation: "git status summarizes staged, unstaged, and untracked changes." },
      { prompt: "What is a merge conflict?", options: ["Overlapping changes Git cannot combine automatically", "A failed login", "A deleted branch", "An empty commit"], answer: 0, explanation: "Conflicts occur when Git cannot automatically reconcile overlapping edits." },
      { prompt: "Which command downloads and integrates remote changes?", options: ["git fetch", "git pull", "git init", "git stash"], answer: 1, explanation: "git pull fetches remote updates and integrates them into the current branch." },
    ],
  },
];

const LEVELS = [
  { name: "Beginner", description: "Just getting started or learning the basics", color: "from-emerald-50 to-white", score: "Starter questions" },
  { name: "Basic", description: "Understand fundamentals, need practice", color: "from-blue-50 to-white", score: "Foundational questions" },
];

type Stage = "catalog" | "level" | "overview" | "test" | "result";

function SkillPracticeContent() {
  const [stage, setStage] = useState<Stage>("catalog");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [catalogMode, setCatalogMode] = useState<"Skills" | "Topics">("Skills");
  const [selectedSkill, setSelectedSkill] = useState<Skill>(SKILLS[0]);
  const [selectedTopic, setSelectedTopic] = useState<SkillTopic | null>(null);
  const [selectedLevel, setSelectedLevel] = useState("Basic");
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [showSummary, setShowSummary] = useState(false);
  const [fullScreenNotice, setFullScreenNotice] = useState("");
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);

  const categories = useMemo(() => ["All", ...new Set(SKILLS.map((skill) => skill.category))], []);
  const filteredSkills = SKILLS.filter((skill) =>
    (category === "All" || skill.category === category) &&
    `${skill.name} ${skill.category} ${skill.description}`.toLowerCase().includes(query.toLowerCase()),
  );
  const filteredTopics = SKILLS.flatMap((skill) =>
    skill.topics
      .filter((topic) => (category === "All" || skill.category === category) && `${topic.name} ${skill.name} ${skill.category}`.toLowerCase().includes(query.toLowerCase()))
      .map((topic) => ({ skill, topic })),
  );
  const catalogItems = catalogMode === "Skills"
    ? filteredSkills.map((skill) => ({ skill, topic: null as SkillTopic | null, title: skill.name, description: skill.description, questionCount: skill.questions.length }))
    : filteredTopics.map(({ skill, topic }) => ({ skill, topic, title: topic.name, description: `Focused ${skill.name} practice for ${topic.name.toLowerCase()}.`, questionCount: topic.questionIndexes.length }));
  const assessmentQuestions = selectedTopic
    ? selectedTopic.questionIndexes.map((index) => selectedSkill.questions[index])
    : selectedSkill.questions;
  const score = assessmentQuestions.reduce((total, question, index) => total + (answers[index] === question.answer ? 1 : 0), 0);
  const answeredCount = Object.keys(answers).length;
  const question = assessmentQuestions[currentQuestion];
  const remainingTime = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) throw new Error("Saved skill practice history is not a list.");
      const validAttempts = parsed.filter((attempt): attempt is AttemptRecord =>
        typeof attempt === "object" &&
        attempt !== null &&
        "skill" in attempt && typeof attempt.skill === "string" &&
        "topic" in attempt && (typeof attempt.topic === "string" || attempt.topic === null) &&
        "level" in attempt && typeof attempt.level === "string" &&
        "score" in attempt && typeof attempt.score === "number" &&
        "total" in attempt && typeof attempt.total === "number" &&
        "answers" in attempt && Array.isArray(attempt.answers) && attempt.answers.every((answer: unknown) => Number.isInteger(answer)) &&
        "completedAt" in attempt && typeof attempt.completedAt === "string",
      );
      setAttempts(validAttempts.slice(0, 20));
    } catch (cause) {
      console.error("Could not load skill practice history.", cause);
    }
  }, []);

  useEffect(() => {
    if (stage !== "test") return;
    const timer = window.setInterval(() => {
      setSecondsLeft((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== "test" || secondsLeft !== 0) return;
    recordAttempt();
    setShowSummary(false);
    setStage("result");
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, [stage, secondsLeft]);

  function chooseSkill(skill: Skill) {
    setSelectedSkill(skill);
    setSelectedTopic(null);
    setStage("level");
  }

  function chooseTopic(skill: Skill, topic: SkillTopic) {
    setSelectedSkill(skill);
    setSelectedTopic(topic);
    setStage("level");
  }

  function startAssessment() {
    setCurrentQuestion(0);
    setAnswers({});
    setSecondsLeft(20 * 60);
    setFullScreenNotice("");
    setStage("overview");
  }

  async function beginTest() {
    if (document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        setFullScreenNotice("Full-screen mode was not enabled. You can still continue your practice.");
      }
    }
    setSecondsLeft(20 * 60);
    setStage("test");
  }

  function finishTest() {
    recordAttempt();
    setShowSummary(false);
    setStage("result");
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  function recordAttempt() {
    const attempt: AttemptRecord = {
      skill: selectedSkill.name,
      topic: selectedTopic?.name ?? null,
      level: selectedLevel,
      score,
      total: assessmentQuestions.length,
      answers: assessmentQuestions.map((_, index) => answers[index] ?? -1),
      completedAt: new Date().toISOString(),
    };
    const nextAttempts = [attempt, ...attempts].slice(0, 20);
    setAttempts(nextAttempts);
    try {
      window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(nextAttempts));
    } catch (cause) {
      console.error("Could not save skill practice history.", cause);
    }
  }

  const hero = (
    <section className="relative overflow-hidden rounded-[26px] border border-[#e4e9f5] bg-gradient-to-r from-[#f3f0ff] via-[#edf3ff] to-[#e5f4ff] px-6 py-8 sm:px-10 sm:py-9">
      <div className="relative z-10 max-w-2xl lg:max-w-[58%]">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#211b86] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-white shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-[#dcd7ff]" /> AI-POWERED
        </span>
        <h1 className="mt-4 text-[clamp(2rem,5vw,3.3rem)] font-black leading-[1.05] tracking-tight text-[#34343b]">
          Skill-Based <span className="text-[#0879e8]">Practice</span>
        </h1>
        <p className="mt-3 text-sm font-medium text-[#5e6471] sm:text-base">Pick a skill or topic, test yourself, and discover where to improve.</p>
      </div>
      <div className="relative mx-auto mt-8 flex h-36 max-w-[390px] items-center justify-center lg:absolute lg:right-8 lg:top-1/2 lg:mt-0 lg:w-[38%] lg:-translate-y-1/2">
        <div className="absolute bottom-1 h-20 w-64 rounded-full bg-blue-400/20 blur-2xl" />
        <svg aria-hidden="true" viewBox="0 0 360 190" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="practice-screen" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f8fbff" /><stop offset="1" stopColor="#b6d2f3" /></linearGradient>
            <linearGradient id="practice-base" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f8fafc" /><stop offset="0.5" stopColor="#9da9b8" /><stop offset="1" stopColor="#e9eef4" /></linearGradient>
          </defs>
          <path d="M92 27q1-6 7-6h162q6 0 5 6l-9 102H82z" fill="#222831" />
          <path d="M99 34h159l-8 87H90z" fill="url(#practice-screen)" />
          <path d="M82 127h175l31 19q5 4-4 6H63q-8-2-2-6z" fill="url(#practice-base)" stroke="#8895a4" strokeWidth="1.5" />
          <path d="M127 129h87l9 12h-105z" fill="#aeb8c5" />
          <path d="M59 153q111 8 230 0" fill="none" stroke="#718094" strokeWidth="2" opacity=".65" />
        </svg>
        <div className="absolute left-[8%] top-[35%] flex w-[84%] justify-center gap-2">
          {["microsoft", "google", "nvidia"].map((company, index) => (
            <span key={company} className={`flex h-[54px] w-[58px] items-center justify-center rounded-xl border border-white bg-white p-2.5 shadow-[0_8px_18px_rgba(45,55,90,0.2)] ${index === 1 ? "-translate-y-2" : ""}`}>
              <img src={`/company-logos/${company}.png`} alt={`${company} logo`} className="h-full w-full object-contain" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#fbfcff] md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-hidden">
        {stage === "test" ? (
          <div className="min-h-screen bg-[#f7f8fb]">
            <header className="flex items-center justify-between border-b border-[#e5e8ee] bg-white px-4 py-3 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1768bd] text-sm font-black text-white">I</span>
                <span className="text-sm font-bold text-[#3d4654]">{selectedSkill.name} · Skill Practice</span>
              </div>
              <button type="button" onClick={() => setShowSummary(true)} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe4ec] px-3 py-2 text-xs font-bold text-[#465264] hover:bg-[#f5f7fa]">
                <CircleHelp className="h-4 w-4" /> Question Summary
              </button>
            </header>
            <div className="mx-auto grid min-h-[calc(100vh-61px)] max-w-7xl grid-cols-1 lg:grid-cols-[250px_minmax(0,1fr)]">
              <aside className="border-b border-[#e5e8ee] bg-white p-5 lg:border-b-0 lg:border-r">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#7b8491]">Assessment checks</p>
                <div className="mt-5 space-y-3 text-xs font-semibold text-[#465264]">
                  <p className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Practice mode</p>
                  <p className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> No camera required</p>
                  <p className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-blue-600" /> {remainingTime} remaining</p>
                </div>
                <div className="mt-7 rounded-xl bg-[#f5f7fb] p-4">
                  <p className="text-xs font-extrabold text-[#414c5e]">Progress</p>
                  <p className="mt-2 text-2xl font-black text-[#1768bd]">{answeredCount}<span className="text-sm font-semibold text-[#8390a0]"> / {assessmentQuestions.length}</span></p>
                  <div className="mt-3 h-1.5 rounded-full bg-[#e1e6ee]"><div className="h-full rounded-full bg-[#1678df] transition-all" style={{ width: `${(answeredCount / assessmentQuestions.length) * 100}%` }} /></div>
                </div>
              </aside>
              <section className="mx-auto flex w-full max-w-4xl flex-col px-4 py-7 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#748096]">{selectedSkill.name}{selectedTopic ? ` · ${selectedTopic.name}` : ""} · {selectedLevel}</p>
                    <h1 className="mt-1 text-xl font-extrabold text-[#252d3b]">Question {currentQuestion + 1} of {assessmentQuestions.length}</h1>
                  </div>
                  <span className="rounded-lg bg-blue-100 px-3 py-2 font-mono text-sm font-extrabold text-blue-800">{remainingTime}</span>
                </div>
                <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[#e5eaf1]"><div className="h-full rounded-full bg-[#1877d2] transition-all" style={{ width: `${((currentQuestion + 1) / assessmentQuestions.length) * 100}%` }} /></div>
                <article className="mt-7 rounded-2xl border border-[#e3e8ef] bg-white p-5 shadow-sm sm:p-7">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#738097]">Choose one answer</p>
                  <h2 className="mt-3 text-lg font-bold leading-7 text-[#293344]">{question.prompt}</h2>
                  <div className="mt-6 space-y-3">
                    {question.options.map((option, index) => (
                      <button key={option} type="button" onClick={() => setAnswers((current) => ({ ...current, [currentQuestion]: index }))} aria-pressed={answers[currentQuestion] === index} className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors ${answers[currentQuestion] === index ? "border-[#2981db] bg-[#eff7ff] text-[#175b9e]" : "border-[#e3e8ef] text-[#465264] hover:border-[#b8cce4] hover:bg-[#fafcff]"}`}>
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${answers[currentQuestion] === index ? "border-[#2981db] bg-[#2981db] text-white" : "border-[#d7dce4] bg-white"}`}>{String.fromCharCode(65 + index)}</span>{option}
                      </button>
                    ))}
                  </div>
                </article>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-7">
                  <button type="button" onClick={() => setCurrentQuestion((current) => Math.max(0, current - 1))} disabled={currentQuestion === 0} className="rounded-full border border-[#d9e0e9] bg-white px-5 py-2.5 text-sm font-bold text-[#556174] disabled:opacity-40">Previous</button>
                  <button type="button" onClick={() => currentQuestion === assessmentQuestions.length - 1 ? setShowSummary(true) : setCurrentQuestion((current) => current + 1)} className="inline-flex items-center gap-2 rounded-full bg-[#0879e8] px-6 py-2.5 text-sm font-extrabold text-white hover:bg-[#066ad0]">
                    {currentQuestion === assessmentQuestions.length - 1 ? "Review answers" : "Save & Next"} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </section>
            </div>
            {fullScreenNotice && <p role="status" className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-amber-100 px-4 py-2 text-xs font-semibold text-amber-900 shadow-lg">{fullScreenNotice}</p>}
            {showSummary && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowSummary(false); }}>
                <section role="dialog" aria-modal="true" aria-labelledby="question-summary-title" className="w-full max-w-xl rounded-2xl border border-[#e2e6ec] bg-white p-5 shadow-2xl sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div><h2 id="question-summary-title" className="text-lg font-extrabold text-[#2e3746]">Question Summary</h2><p className="mt-1 text-xs text-[#758196]">Review answered and unanswered questions.</p></div>
                    <button type="button" onClick={() => setShowSummary(false)} aria-label="Close summary" className="rounded-lg p-2 text-[#6e7989] hover:bg-[#f3f5f8]"><X className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {answeredCount === assessmentQuestions.length ? "You have answered every question. Ready to finish your practice?" : `You have answered ${answeredCount} of ${assessmentQuestions.length} questions. You can return to unanswered questions before finishing.`}
                  </div>
                  <div className="mt-5 rounded-xl border border-[#e6e9ee] p-4">
                    <div className="flex items-center justify-between text-xs"><span className="font-bold text-[#465264]">{selectedSkill.name}{selectedTopic ? ` · ${selectedTopic.name}` : ""}</span><span className="text-[#778398]">{answeredCount} answered · {assessmentQuestions.length - answeredCount} unanswered</span></div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {assessmentQuestions.map((_, index) => (
                        <button key={index} type="button" onClick={() => { setCurrentQuestion(index); setShowSummary(false); }} aria-label={`Go to question ${index + 1}${answers[index] !== undefined ? ", answered" : ", unanswered"}`} className={`flex h-9 w-9 items-center justify-center rounded-md text-xs font-bold ${answers[index] !== undefined ? "bg-emerald-100 text-emerald-800" : "bg-[#f0f1f3] text-[#596476]"}`}>{index + 1}</button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-6 flex justify-between gap-3">
                    <button type="button" onClick={() => setShowSummary(false)} className="rounded-full border border-[#dce2e9] px-5 py-2.5 text-sm font-bold text-[#566174]">Continue practice</button>
                    <button type="button" onClick={finishTest} className="rounded-full bg-[#e04416] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#c73912]">Finish practice</button>
                  </div>
                </section>
              </div>
            )}
          </div>
        ) : (
          <>
            <header className="border-b border-[#e7ebf3] bg-white px-4 py-4 sm:px-7">
              <div className="mx-auto flex max-w-7xl items-center justify-between">
                <Link href="/dashboard" className="text-xl font-black tracking-tight text-[#252638]">Interv<span className="text-[#0879e8]">AI</span></Link>
                <Link href="/dashboard" className="text-xs font-bold text-[#66748a] hover:text-[#0879e8]">Dashboard</Link>
              </div>
            </header>
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-7 sm:py-8">
              {stage === "catalog" && (
                <>
                  {hero}
                  {attempts.length > 0 && (
                    <section className="mt-6 rounded-[20px] border border-[#e7eaf0] bg-white p-5 shadow-[0_6px_20px_rgba(30,50,80,0.035)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-extrabold text-[#2b3546]">My Attempted Skills ({attempts.length})</h2>
                          <p className="mt-1 text-xs text-[#778397]">Pick up your learning journey where you left off.</p>
                        </div>
                        <span className="rounded-full border border-[#d8e7fb] bg-[#f5faff] px-3 py-1.5 text-[10px] font-bold text-[#276cae]">Saved on this device</span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {attempts.slice(0, 3).map((attempt, index) => (
                          <button key={`${attempt.skill}-${attempt.completedAt}-${index}`} type="button" onClick={() => {
                            const skill = SKILLS.find((item) => item.name === attempt.skill);
                            if (skill) {
                              setSelectedSkill(skill);
                              setSelectedTopic(skill.topics.find((topic) => topic.name === attempt.topic) ?? null);
                              setSelectedLevel(attempt.level);
                              setAnswers(Object.fromEntries(attempt.answers.flatMap((answer, answerIndex) => answer >= 0 ? [[answerIndex, answer]] : [])));
                              setStage("result");
                            }
                          }} className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e9ef] bg-[#fbfcfe] p-3 text-left transition-colors hover:border-[#b8d2ef]">
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-bold text-[#354154]">{attempt.topic || attempt.skill}</span>
                              <span className="mt-1 block text-[10px] text-[#788598]">{attempt.level} · {new Date(attempt.completedAt).toLocaleDateString()}</span>
                            </span>
                            <span className="shrink-0 rounded-lg bg-[#eaf4ff] px-2.5 py-1.5 text-xs font-extrabold text-[#1768bd]">{attempt.score}/{attempt.total}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  <section className="mt-7">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-extrabold text-[#263247]">Choose from the top skills and topics</h2>
                        <p className="mt-1 text-sm text-[#748096]">Find a skill that fits your goals and start practicing.</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex rounded-lg border border-[#e1e5eb] bg-[#f5f6f8] p-1">
                          {(["Skills", "Topics"] as const).map((mode) => <button key={mode} type="button" onClick={() => setCatalogMode(mode)} className={`rounded-md px-3 py-1.5 text-xs font-bold ${catalogMode === mode ? "bg-white text-[#175fb0] shadow-sm" : "text-[#687487]"}`}>{mode}</button>)}
                        </div>
                        <label className="flex items-center gap-2 rounded-full border border-[#dfe4eb] bg-white px-3 py-2">
                          <Search className="h-4 w-4 text-[#8490a0]" />
                          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search for ${catalogMode.toLowerCase()}...`} className="w-36 bg-transparent text-xs outline-none placeholder:text-[#98a2b1] sm:w-44" />
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#69768b]">
                          Category
                          <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-full border border-[#e0e5ed] bg-white px-3 py-2 text-xs font-bold text-[#36445b] outline-none focus:border-[#7daee3]">
                            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                          </select>
                        </label>
                      </div>
                    </div>
                    {catalogItems.length ? (
                      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {catalogItems.map((item, index) => (
                          <article key={`${item.skill.name}-${item.title}`} className="overflow-hidden rounded-[18px] border border-[#e9edf3] bg-white shadow-[0_6px_20px_rgba(30,50,80,0.045)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(30,70,120,0.1)]">
                            <div className={`flex h-[105px] items-center justify-center bg-gradient-to-br ${["from-[#e8f4ff] to-[#cde4ff]", "from-[#f0edff] to-[#dfe5ff]", "from-[#e5f8f2] to-[#cdeee4]"][index % 3]}`}>
                              <span className="bg-gradient-to-r from-[#1462b0] to-[#4593df] bg-clip-text px-4 text-center text-xl font-black tracking-tight text-transparent">{item.title}</span>
                            </div>
                            <div className="p-4">
                              <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-[#293344]">{item.title}</h3><span className="rounded-full bg-[#f0f5fb] px-2.5 py-1 text-[10px] font-bold text-[#5a6c85]">{item.skill.category}</span></div>
                              <p className="mt-1.5 min-h-10 text-xs leading-5 text-[#6e7a8e]">{item.description}</p>
                              <div className="mt-3 flex items-center justify-between border-t border-[#edf0f4] pt-3">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#718096]"><CircleHelp className="h-3.5 w-3.5" /> {item.questionCount} questions · ~5 min</span>
                                <button type="button" onClick={() => item.topic ? chooseTopic(item.skill, item.topic) : chooseSkill(item.skill)} className="inline-flex items-center gap-1.5 rounded-full bg-[#0879e8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#066ad0]">Start <ArrowRight className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-5 rounded-2xl border border-dashed border-[#d7deea] bg-white px-5 py-12 text-center text-sm text-[#738096]">No skills match that search. Try another keyword or category.</div>
                    )}
                  </section>
                </>
              )}

              {stage === "level" && (
                <div className="flex min-h-[calc(100vh-120px)] flex-col">
                  <div className="flex flex-1 items-center justify-center py-10">
                    <section className="w-full max-w-4xl text-center">
                      <span className="inline-flex rounded-full bg-[#eef5ff] px-3 py-1.5 text-xs font-extrabold text-[#1768bd]">{selectedSkill.name} · {selectedSkill.category}</span>
                      <h1 className="mt-5 text-2xl font-extrabold text-[#293344] sm:text-3xl">How comfortable are you with this topic?</h1>
                      <p className="mt-2 text-sm text-[#7a8596]">Choose a starting level. Your questions will be tailored to match.</p>
                      <div className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-3 lg:grid-cols-5">
                        {LEVELS.map((level) => (
                          <button key={level.name} type="button" onClick={() => setSelectedLevel(level.name)} aria-pressed={selectedLevel === level.name} className={`rounded-2xl border bg-gradient-to-b p-6 text-center transition-all ${level.color} ${selectedLevel === level.name ? "border-[#1681ed] ring-2 ring-[#1681ed]/15 shadow-[0_8px_24px_rgba(22,129,237,0.1)]" : "border-[#e0e4ea] hover:border-[#a9c5e5]"}`}>
                            <span className={`mx-auto flex h-14 w-14 items-end justify-center gap-1 rounded-xl p-2 ${level.name === "Beginner" ? "bg-emerald-50" : "bg-lime-50"}`}>
                              {[16, 24, 31, 39].map((height, index) => <span key={height} className={`w-2 rounded-sm ${index < (level.name === "Beginner" ? 2 : 3) ? "bg-emerald-600" : "bg-emerald-200"}`} style={{ height }} />)}
                            </span>
                            <span className="mt-4 block text-sm font-extrabold text-[#334155]">{level.name}</span>
                            <span className="mt-1 block text-xs text-[#818c9d]">{level.description}</span>
                            <span className="mt-2 block text-[10px] font-semibold text-[#9aa4b2]">{level.score}</span>
                          </button>
                        ))}
                        {["Intermediate", "Advanced", "Expert"].map((level) => (
                          <div key={level} aria-disabled="true" className="relative rounded-2xl border border-[#e2e4e8] bg-[#f0f0f0] p-4 text-center opacity-55">
                            <span className="absolute right-2 top-2 rounded-full bg-[#4b27a8] px-2 py-0.5 text-[9px] font-black text-white">PRO</span>
                            <span className="mx-auto flex h-14 w-14 items-end justify-center gap-1 rounded-xl bg-amber-50 p-2">{[16, 24, 31, 39].map((height) => <span key={height} className="w-2 rounded-sm bg-amber-500" style={{ height }} />)}</span>
                            <span className="mt-4 block text-sm font-extrabold text-[#687181]">{level}</span>
                            <span className="mt-1 block text-xs text-[#8d96a3]">More practice levels coming soon</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#e5e8ed] py-4">
                    <button type="button" onClick={() => setStage("catalog")} className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-[#5c6879] hover:text-[#1768bd]"><ArrowLeft className="h-4 w-4" /> Back</button>
                    <button type="button" onClick={startAssessment} className="inline-flex items-center gap-2 rounded-full bg-[#0879e8] px-6 py-2.5 text-sm font-extrabold text-white hover:bg-[#066ad0]">Next <ArrowRight className="h-4 w-4" /></button>
                  </div>
                </div>
              )}

              {stage === "overview" && (
                <div className="grid min-h-[calc(100vh-120px)] gap-6 lg:grid-cols-2">
                  <section className="flex flex-col justify-center rounded-[24px] bg-gradient-to-br from-[#eef6ff] to-[#e8f1ff] p-6 sm:p-9">
                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#1768bd]"><ShieldCheck className="h-4 w-4" /> PRACTICE MODE</span>
                    <h1 className="mt-5 text-3xl font-black text-[#17385f]">{selectedSkill.name} Practice</h1>
                    <p className="mt-2 text-sm text-[#62768f]">Good luck! Take your time and answer each question carefully.</p>
                    <p className="mt-7 text-xs font-extrabold uppercase tracking-wider text-[#6b7d92]">Overview</p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {[["Questions", String(assessmentQuestions.length)], ["Duration", "20 min"], ["Level", selectedLevel]].map(([label, value]) => <div key={label} className="rounded-xl bg-white p-3"><p className="text-[10px] text-[#8190a3]">{label}</p><p className="mt-1 text-sm font-extrabold text-[#36465e]">{value}</p></div>)}
                    </div>
                    <div className="mt-6 rounded-xl bg-white p-4"><p className="text-xs font-bold text-[#53647a]">Practice set</p><p className="mt-2 text-sm font-semibold text-[#35445a]">{selectedTopic?.name ?? `${selectedSkill.name} fundamentals`}</p><p className="mt-1 text-xs text-[#8390a1]">{assessmentQuestions.length} multiple-choice questions · answers can be changed before you finish</p></div>
                  </section>
                  <section className="flex flex-col justify-center py-4 lg:px-5">
                    <h2 className="text-xl font-extrabold text-[#2d3747]">Guidelines</h2>
                    <div className="mt-4 space-y-3">
                      {[
                        "Answer each question individually; unanswered questions are not scored.",
                        "You can move between questions and change answers before submitting.",
                        "Your practice is private to this session and does not require camera access.",
                        "Your score includes explanations to help you learn from each answer.",
                      ].map((text, index) => <div key={text} className="flex gap-3 rounded-xl bg-[#f5f6f8] p-4 text-sm leading-5 text-[#566174]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e2efff] text-xs font-extrabold text-[#1768bd]">{index + 1}</span>{text}</div>)}
                    </div>
                    {fullScreenNotice && <p role="status" className="mt-4 text-xs text-amber-700">{fullScreenNotice}</p>}
                    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7eaf0] pt-5">
                      <button type="button" onClick={() => setStage("level")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#5c6879] hover:text-[#1768bd]"><ArrowLeft className="h-4 w-4" /> Back</button>
                      <button type="button" onClick={() => void beginTest()} className="inline-flex items-center gap-2 rounded-full bg-[#0879e8] px-7 py-3 text-sm font-extrabold text-white hover:bg-[#066ad0]">Start practice <ArrowRight className="h-4 w-4" /></button>
                    </div>
                    <p className="mt-3 text-center text-[11px] text-[#8b95a4]"><Maximize className="mr-1 inline h-3 w-3" /> Full screen is optional; use it for fewer distractions.</p>
                  </section>
                </div>
              )}

              {stage === "result" && (
                <section className="mx-auto flex min-h-[calc(100vh-120px)] max-w-3xl items-center justify-center py-10">
                  <div className="w-full rounded-[26px] border border-[#e5eaf1] bg-white p-6 text-center shadow-[0_16px_50px_rgba(35,55,90,0.08)] sm:p-10">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Check className="h-8 w-8" /></div>
                    <p className="mt-5 text-xs font-extrabold uppercase tracking-widest text-[#75839a]">Practice complete · {selectedLevel}</p>
                    <h1 className="mt-2 text-2xl font-black text-[#293344]">{selectedSkill.name} results</h1>
                    <p className="mt-5 text-5xl font-black text-[#1768bd]">{score}<span className="text-2xl text-[#8b96a6]"> / {assessmentQuestions.length}</span></p>
                    <p className="mt-2 text-sm text-[#69778b]">{Math.round((score / assessmentQuestions.length) * 100)}% correct · {answeredCount} answered</p>
                    <div className="mt-7 space-y-3 text-left">
                      {assessmentQuestions.map((item, index) => {
                        const correct = answers[index] === item.answer;
                        return <article key={item.prompt} className={`rounded-xl border p-4 ${correct ? "border-emerald-100 bg-emerald-50/60" : "border-rose-100 bg-rose-50/50"}`}>
                          <p className="text-sm font-bold text-[#344054]">{index + 1}. {item.prompt}</p>
                          <p className="mt-1.5 text-xs text-[#657286]">{correct ? "Correct" : `Correct answer: ${item.options[item.answer]}`} · {item.explanation}</p>
                        </article>;
                      })}
                    </div>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                      <button type="button" onClick={startAssessment} className="rounded-full bg-[#0879e8] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#066ad0]">Try again</button>
                      <button type="button" onClick={() => setStage("catalog")} className="rounded-full border border-[#dfe4eb] bg-white px-6 py-3 text-sm font-bold text-[#566174] hover:border-[#9dbde0]">Explore more skills</button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function SkillPracticePage() {
  return (
    <RequireOnboarding>
      <SkillPracticeContent />
    </RequireOnboarding>
  );
}
