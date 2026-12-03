(function () {
  "use strict";
  if (!window.DATA) return;

  window.DATA.COURSES_DETAILED = [
    {
      id: "programming-fundamentals",
      title: "Programming Fundamentals (C, C++)",
      category: "Programming",
      badge: "Trending",
      price: "₹799",
      originalPrice: "₹2,999",
      duration: "3 Months",
      level: "Beginner",
      shortDesc: "Master C & C++ syntax, pointers, memory management, OOPs, and problem-solving from scratch.",
      tech: ["C", "C++", "Pointers", "OOPs"],
      bannerBg: "linear-gradient(135deg, #27150a 0%, #431407 100%)",
      bannerAccent: "#f97316",
      modules: [
        { title: "C Basics, Loops & Functions", duration: "2 Weeks" },
        { title: "Pointers, Arrays & Memory", duration: "3 Weeks" },
        { title: "C++ OOPs & STL Foundations", duration: "4 Weeks" }
      ]
    },
    {
      id: "python-and-java",
      title: "Python and Java",
      category: "Programming",
      badge: "Job Ready",
      price: "₹799",
      originalPrice: "₹3,499",
      duration: "3 Months",
      level: "Beginner to Intermediate",
      shortDesc: "Build strong dual-language fluency in Python scripting and Java OOPs, collections, and backend basics.",
      tech: ["Python", "Java", "OOPs", "Collections"],
      bannerBg: "linear-gradient(135deg, #091e3a 0%, #0f294a 100%)",
      bannerAccent: "#38bdf8",
      modules: [
        { title: "Python Core & Data Structures", duration: "4 Weeks" },
        { title: "Java OOPs & Exception Handling", duration: "4 Weeks" },
        { title: "Collections & Mini Projects", duration: "4 Weeks" }
      ]
    },
    {
      id: "core-computer-science",
      title: "Core Computer Science",
      category: "Core CS",
      badge: "Certificate Included",
      price: "₹699",
      originalPrice: "₹2,499",
      duration: "3 Months",
      level: "Intermediate",
      shortDesc: "Master OS, DBMS, Computer Networks, and SQL — the core subjects tested in every technical interview.",
      tech: ["OS", "DBMS", "CN", "SQL"],
      bannerBg: "linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)",
      bannerAccent: "#a78bfa",
      modules: [
        { title: "Operating Systems & Concurrency", duration: "4 Weeks" },
        { title: "DBMS, Normalization & SQL", duration: "4 Weeks" },
        { title: "Computer Networks & HTTP/TCP", duration: "4 Weeks" }
      ]
    },
    {
      id: "ai-genai-agentic-ai",
      title: "AI, GenAI and Agentic AI",
      category: "AI & ML",
      badge: "Trending",
      price: "₹999",
      originalPrice: "₹4,999",
      duration: "3 Months",
      level: "Intermediate",
      shortDesc: "From LLMs & Prompt Engineering to RAG pipelines and autonomous AI Agents with real-world projects.",
      tech: ["GenAI", "RAG", "AI Agents", "LLMs"],
      bannerBg: "linear-gradient(135deg, #2e1065 0%, #4c1d95 100%)",
      bannerAccent: "#c084fc",
      modules: [
        { title: "LLM Foundations & Prompting", duration: "3 Weeks" },
        { title: "RAG & Vector Databases", duration: "4 Weeks" },
        { title: "Building Autonomous AI Agents", duration: "5 Weeks" }
      ]
    },
    {
      id: "data-engineering",
      title: "Data Engineering",
      category: "Data",
      badge: "Job Ready",
      price: "₹999",
      originalPrice: "₹4,499",
      duration: "3 Months",
      level: "Intermediate",
      shortDesc: "Design scalable ETL pipelines, data warehouses, Spark workflows, and cloud data architectures.",
      tech: ["SQL", "ETL", "Spark", "Airflow"],
      bannerBg: "linear-gradient(135deg, #064e3b 0%, #0f766e 100%)",
      bannerAccent: "#34d399",
      modules: [
        { title: "Advanced SQL & Data Modeling", duration: "4 Weeks" },
        { title: "ETL Pipelines & Apache Spark", duration: "4 Weeks" },
        { title: "Cloud Warehousing & Orchestration", duration: "4 Weeks" }
      ]
    },
    {
      id: "devops-fundamentals",
      title: "DevOps Fundamentals",
      category: "DevOps",
      badge: "Certificate Included",
      price: "₹799",
      originalPrice: "₹3,499",
      duration: "3 Months",
      level: "Intermediate",
      shortDesc: "Learn Linux, Git, Docker, CI/CD pipelines, and cloud deployment practices used by modern teams.",
      tech: ["Docker", "CI/CD", "Linux", "Git"],
      bannerBg: "linear-gradient(135deg, #172554 0%, #1e3a8a 100%)",
      bannerAccent: "#60a5fa",
      modules: [
        { title: "Linux & Git Workflows", duration: "3 Weeks" },
        { title: "Docker Containers & Compose", duration: "4 Weeks" },
        { title: "CI/CD & Cloud Deployment", duration: "5 Weeks" }
      ]
    },
    {
      id: "agile-development",
      title: "Agile Development",
      category: "Software Engineering",
      badge: "Certificate Included",
      price: "₹499",
      originalPrice: "₹1,999",
      duration: "3 Months",
      level: "Beginner",
      shortDesc: "Understand Scrum, Kanban, sprint planning, story estimation, and real-world team collaboration.",
      tech: ["Scrum", "Kanban", "Jira", "Sprints"],
      bannerBg: "linear-gradient(135deg, #3b0764 0%, #581c87 100%)",
      bannerAccent: "#e879f9",
      modules: [
        { title: "Agile Mindset & Scrum Roles", duration: "4 Weeks" },
        { title: "Sprint Planning & Retrospectives", duration: "4 Weeks" },
        { title: "Kanban & Delivery Metrics", duration: "4 Weeks" }
      ]
    },
    {
      id: "placement-preparation",
      title: "Placement Preparation",
      category: "Career",
      badge: "Job Ready",
      price: "₹799",
      originalPrice: "₹3,999",
      duration: "3 Months",
      level: "All Levels",
      shortDesc: "Complete placement readiness: Aptitude, DSA patterns, Resume building, and Mock Technical + HR interviews.",
      tech: ["DSA", "Aptitude", "Mock Interviews", "Resume"],
      bannerBg: "linear-gradient(135deg, #111827 0%, #1f2937 100%)",
      bannerAccent: "#fbbf24",
      modules: [
        { title: "Quantitative & Logical Aptitude", duration: "4 Weeks" },
        { title: "DSA Interview Patterns", duration: "4 Weeks" },
        { title: "Resume & Mock Interviews", duration: "4 Weeks" }
      ]
    }
  ];
})();
