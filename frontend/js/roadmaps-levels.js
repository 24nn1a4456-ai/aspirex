/* ============================================
   ASPIREX – Level-by-Level Roadmap Metadata & Assessments
   Enriches all 5 roadmaps in DATA.ROADMAPS without modifying other modules.
   ============================================ */
(function () {
  "use strict";
  if (typeof DATA === "undefined" || !DATA.ROADMAPS) return;

  DATA.ROADMAP_LEVELS = {
    "AI Engineer": [
      {
        icon: "🐍",
        difficulty: "Beginner",
        estimatedTime: "45-60 Hours",
        skillsGained: ["Python 3", "Data Structures", "OOP", "NumPy", "Pandas", "Linear Algebra", "Probability & Stats"],
        expectedOutcome: "Write clean modular Python programs using functions, collections, and OOP, perform vectorized matrix math with NumPy, and analyze datasets using Pandas and statistical tests.",
        whatToLearn: [
          "Python fundamentals: syntax, variables, data types & type casting",
          "Conditional statements (if/elif/else) and loops (for, while, comprehensions)",
          "Functions, parameters, return values, lambda & modular code",
          "Core collections: lists, tuples, sets, and dictionaries",
          "Object-oriented Python, file handling & virtual environments (venv/pip)",
          "NumPy arrays, broadcasting, and vectorized linear algebra (vectors, dot products, matrices)",
          "Pandas DataFrames, data cleaning, probability distributions, Bayes theorem & hypothesis testing"
        ],
        learningOrder: [
          "1. Master Python fundamentals: variables, data types, conditionals, and loops.",
          "2. Practice writing reusable functions and working with lists, tuples, sets, and dicts.",
          "3. Learn OOP classes, error handling, and virtual environments.",
          "4. Build vectorized array & linear algebra fluency with NumPy.",
          "5. Clean and summarize real CSV datasets with Pandas.",
          "6. Study probability distributions, Bayes rule, and statistical hypothesis testing."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Python and Java Track", url: "#course-detail?id=python-and-java" },
          { type: "Docs", title: "Python 3 Official Tutorial", url: "https://docs.python.org/3/tutorial/" },
          { type: "Docs", title: "NumPy & Pandas Official Quickstart", url: "https://numpy.org/doc/stable/user/quickstart.html" },
          { type: "Video", title: "3Blue1Brown: Essence of Linear Algebra", url: "https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab" },
          { type: "Notes", title: "ASPIREX Study Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Python Collections & Function Drills", desc: "Solve 15 exercises using list/dict comprehensions, sets, and reusable helper functions." },
          { type: "Coding", title: "NumPy Matrix Exercises", desc: "Implement dot product, cosine similarity, and z-score normalization from scratch." },
          { type: "MCQ", title: "Linear Algebra & Probability Quiz", desc: "Solve conceptual MCQs on Bayes rule, variance, and matrix rank." },
          { type: "Challenge", title: "Pandas Exploratory Data Cleaning", desc: "Clean a messy CSV dataset with missing values and compute group-by summaries." }
        ],
        miniProjects: [
          { title: "Student Performance Statistical Analyzer", desc: "Load a student grades CSV with Pandas, compute distributions, correlations, and clean summary insights.", deliverables: "Jupyter notebook + summary stats script" },
          { title: "NumPy Linear Algebra Toolkit", desc: "Build a pure-NumPy Python module that computes cosine similarity, projections, and linear transforms.", deliverables: "Python module with unit tests" }
        ],
        assessment: [
          { q: "Which Python collection stores unique unordered elements and supports fast membership checks?", options: ["list", "tuple", "set", "string"], answer: 2, explanation: "A Python set stores unique hashable elements with O(1) average lookup time." },
          { q: "Which NumPy operation computes the dot product of two 1D arrays a and b?", options: ["a * b", "np.dot(a, b)", "np.add(a, b)", "np.concat(a, b)"], answer: 1, explanation: "np.dot(a, b) (or a @ b) computes the dot product, whereas a * b performs element-wise multiplication." },
          { q: "In Pandas, which method removes rows containing missing (NaN) values?", options: ["df.fillna()", "df.dropna()", "df.isnull()", "df.remove_na()"], answer: 1, explanation: "df.dropna() drops rows (or columns with axis=1) that contain NaN values." },
          { q: "What does Bayes' Theorem calculate?", options: ["Matrix determinant", "Conditional probability P(A|B) using prior & likelihood", "Mean squared error", "Euclidean distance"], answer: 1, explanation: "Bayes' Theorem updates the prior probability P(A) to posterior P(A|B) given evidence B." },
          { q: "Why is vectorization in NumPy faster than Python for-loops?", options: ["It uses HTML workers", "It executes contiguous C-level loops without Python interpreter overhead", "It skips floating point math", "It runs only on GPUs"], answer: 1, explanation: "NumPy delegates array operations to compiled C routines over contiguous memory blocks." }
        ]
      },
      {
        icon: "📊",
        difficulty: "Intermediate",
        estimatedTime: "50-65 Hours",
        skillsGained: ["Supervised Learning", "Unsupervised Learning", "Scikit-Learn", "Feature Engineering", "Model Evaluation"],
        expectedOutcome: "Train, tune, and evaluate regression, classification, and clustering models using Scikit-Learn without data leakage.",
        whatToLearn: [
          "Supervised learning: Linear Regression, Logistic Regression, Decision Trees",
          "Ensemble methods: Random Forest, Gradient Boosting, XGBoost",
          "Unsupervised learning: K-Means clustering and PCA dimensionality reduction",
          "Feature engineering: encoding, scaling, imputation, and pipelines",
          "Model evaluation: train/val/test split, cross-validation, ROC-AUC, F1-score"
        ],
        learningOrder: [
          "1. Understand bias-variance tradeoff and train/test splitting.",
          "2. Build Linear & Logistic Regression models in Scikit-Learn.",
          "3. Master Decision Trees, Random Forests, and XGBoost.",
          "4. Practice K-Means clustering and PCA for unlabeled data.",
          "5. Use Scikit-Learn Pipelines, GridSearchCV, and ROC-AUC metrics."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX AI, GenAI & Agentic AI", url: "#course-detail?id=ai-genai-agentic-ai" },
          { type: "Docs", title: "Scikit-Learn User Guide", url: "https://scikit-learn.org/stable/user_guide.html" },
          { type: "Practice", title: "ASPIREX Python & ML Coding Practice", url: "#practice" },
          { type: "Notes", title: "ASPIREX Study Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Scikit-Learn Pipeline Builder", desc: "Create a Pipeline with StandardScaler and LogisticRegression on an imbalanced dataset." },
          { type: "MCQ", title: "Evaluation Metrics & Overfitting Drills", desc: "Practice choosing between Precision, Recall, F1, and RMSE for real scenarios." },
          { type: "Challenge", title: "Hyperparameter Tuning Challenge", desc: "Compare Random Forest vs XGBoost using 5-fold cross-validation." }
        ],
        miniProjects: [
          { title: "House Price Prediction Engine", desc: "Predict housing prices using feature engineering, Ridge/Lasso, and Random Forest.", deliverables: "Trained pipeline + RMSE comparison report" },
          { title: "Customer Churn Classifier", desc: "Build a churn prediction model optimized for Recall and ROC-AUC.", deliverables: "Scikit-Learn model + confusion matrix analysis" }
        ],
        assessment: [
          { q: "Why should feature scaling (StandardScaler) be fit ONLY on the training set?", options: ["To make training slower", "To prevent data leakage from test statistics into the model", "Because test sets have no numbers", "To increase overfitting"], answer: 1, explanation: "Fitting scalers on test data leaks distribution info; always fit on train and transform test." },
          { q: "Which metric is best for imbalanced binary classification (e.g. 1% fraud)?", options: ["Raw Accuracy", "Precision-Recall / F1-score / ROC-AUC", "R-squared", "Mean Absolute Error"], answer: 1, explanation: "Accuracy can be 99% by predicting all negative; F1 and PR-AUC reflect minority-class performance." },
          { q: "What is K-Means an example of?", options: ["Supervised regression", "Unsupervised clustering", "Reinforcement learning", "Dimensionality expansion"], answer: 1, explanation: "K-Means partitions unlabeled data into K clusters based on distance to centroids." },
          { q: "High training accuracy (99%) and low validation accuracy (62%) indicates:", options: ["Underfitting", "Overfitting", "Zero variance", "Perfect generalization"], answer: 1, explanation: "The model memorized training noise and fails to generalize to unseen data (overfitting)." },
          { q: "What does cross-validation (e.g. 5-fold CV) help with?", options: ["Deleting features", "Reliable model performance estimation across multiple splits", "Replacing the test set permanently", "Increasing learning rate"], answer: 1, explanation: "K-fold CV averages performance across K splits, reducing variance from a single split." }
        ]
      },
      {
        icon: "🧠",
        difficulty: "Intermediate",
        estimatedTime: "55-70 Hours",
        skillsGained: ["PyTorch", "Neural Networks", "Backpropagation", "CNNs", "Transfer Learning"],
        expectedOutcome: "Design, train, and debug deep neural networks and CNNs in PyTorch using GPUs and transfer learning.",
        whatToLearn: [
          "Perceptrons, activation functions (ReLU, Sigmoid, Softmax), and MLPs",
          "Backpropagation, chain rule, and gradient descent optimizers (Adam, SGD)",
          "PyTorch tensors, autograd, nn.Module, and DataLoader",
          "Convolutional Neural Networks (CNNs): Conv2d, pooling, feature maps",
          "Regularization: Dropout, BatchNorm, weight decay, and transfer learning (ResNet)"
        ],
        learningOrder: [
          "1. Build a 2-layer neural network forward & backward pass conceptually.",
          "2. Learn PyTorch autograd, Dataset, DataLoader, and training loop.",
          "3. Train an MLP classifier with Adam and CrossEntropyLoss.",
          "4. Study CNNs and build an image classifier.",
          "5. Fine-tune a pretrained ResNet model using transfer learning."
        ],
        resourceLinks: [
          { type: "Docs", title: "PyTorch Official 60-Minute Blitz", url: "https://pytorch.org/tutorials/beginner/deep_learning_60min_blitz.html" },
          { type: "Course", title: "Fast.ai Practical Deep Learning", url: "https://course.fast.ai/" },
          { type: "Course", title: "ASPIREX AI, GenAI & Agentic AI", url: "#course-detail?id=ai-genai-agentic-ai" },
          { type: "Notes", title: "ASPIREX Study Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "PyTorch Training Loop from Scratch", desc: "Write a clean train/eval loop with loss tracking and early stopping." },
          { type: "MCQ", title: "Backprop & CNN Architecture Quiz", desc: "Test understanding of vanishing gradients, stride, padding, and BatchNorm." },
          { type: "Challenge", title: "Transfer Learning Fine-Tuner", desc: "Freeze backbone layers of ResNet18 and train a custom classification head." }
        ],
        miniProjects: [
          { title: "Medical X-Ray / Plant Disease Image Classifier", desc: "Fine-tune a pretrained CNN in PyTorch with data augmentation and Grad-CAM.", deliverables: "PyTorch training script + validation accuracy report" },
          { title: "Handwritten Digit MLP from Scratch", desc: "Implement forward/backprop on MNIST using pure NumPy or PyTorch.", deliverables: "Notebook comparing SGD vs Adam" }
        ],
        assessment: [
          { q: "Why do deep neural networks need non-linear activation functions like ReLU?", options: ["To slow down training", "Without non-linearity, stacked layers collapse into a single linear transformation", "To convert images to CSV", "To remove weights"], answer: 1, explanation: "Compositions of linear layers remain linear; ReLU enables learning complex non-linear functions." },
          { q: "In PyTorch, why do we call optimizer.zero_grad() before loss.backward()?", options: ["To delete the model", "Because PyTorch accumulates gradients by default across batches", "To reset the learning rate", "To move data to CPU"], answer: 1, explanation: "Gradients accumulate in .grad buffers unless explicitly zeroed each training step." },
          { q: "What is the main benefit of Transfer Learning with a pretrained ResNet?", options: ["No labels are ever needed", "Reuses learned visual features, requiring less data and training time", "Eliminates Python", "Guarantees 100% accuracy"], answer: 1, explanation: "Pretrained backbones already extract edges, textures, and shapes effectively." },
          { q: "Which technique randomly zeroes neuron outputs during training to reduce overfitting?", options: ["Dropout", "MaxPooling", "Softmax", "Tokenization"], answer: 0, explanation: "Dropout prevents co-adaptation of neurons and acts as an ensemble regularizer." },
          { q: "Which loss function is standard for multi-class single-label classification in PyTorch?", options: ["MSELoss", "CrossEntropyLoss", "L1Loss", "CosineEmbeddingLoss"], answer: 1, explanation: "CrossEntropyLoss combines LogSoftmax and NLLLoss for multi-class classification." }
        ]
      },
      {
        icon: "✨",
        difficulty: "Intermediate",
        estimatedTime: "50-60 Hours",
        skillsGained: ["Transformers", "LLMs", "Prompt Engineering", "Embeddings", "RAG", "Agentic AI"],
        expectedOutcome: "Build production Retrieval-Augmented Generation (RAG) and LLM applications with structured prompting and vector search.",
        whatToLearn: [
          "Transformer architecture: tokenization, embeddings, and self-attention",
          "Prompt engineering: system prompts, few-shot, chain-of-thought, JSON outputs",
          "Text embeddings & semantic similarity search",
          "Vector databases (ChromaDB / FAISS / Pinecone) & chunking strategies",
          "Retrieval-Augmented Generation (RAG) & agentic tool calling"
        ],
        learningOrder: [
          "1. Understand tokenization, context windows, and self-attention.",
          "2. Master structured prompt engineering and evaluation.",
          "3. Generate embeddings and index documents in a vector store.",
          "4. Build a complete RAG pipeline (chunk -> embed -> retrieve -> generate).",
          "5. Add memory, citations, and hallucination guardrails."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX AI, GenAI & Agentic AI", url: "#course-detail?id=ai-genai-agentic-ai" },
          { type: "Course", title: "Hugging Face LLM Course", url: "https://huggingface.co/learn/nlp-course" },
          { type: "Docs", title: "Google Gemini API Documentation", url: "https://ai.google.dev/docs" },
          { type: "Notes", title: "ASPIREX Study Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Semantic Search with Embeddings", desc: "Embed 50 FAQ paragraphs and rank top-3 matches using cosine similarity." },
          { type: "MCQ", title: "Transformers & RAG Architecture Quiz", desc: "Practice questions on attention, chunk overlap, temperature, and grounding." },
          { type: "Challenge", title: "Structured JSON Prompting", desc: "Design a prompt that reliably extracts skills and action items in valid JSON." }
        ],
        miniProjects: [
          { title: "PDF Study Assistant (RAG Chatbot)", desc: "Upload lecture PDFs, chunk & index them, and answer student questions with page citations.", deliverables: "Working RAG backend + evaluation test queries" },
          { title: "AI Code Reviewer CLI", desc: "Send git diffs to an LLM with structured rubric prompts to flag bugs and suggest fixes.", deliverables: "Python CLI tool" }
        ],
        assessment: [
          { q: "What problem does Retrieval-Augmented Generation (RAG) primarily solve?", options: ["GPU overheating", "LLM hallucinations and lack of private/up-to-date knowledge", "Slow CSS rendering", "SQL syntax errors only"], answer: 1, explanation: "RAG retrieves relevant external documents at query time to ground the LLM's response." },
          { q: "In Transformers, what does Self-Attention compute?", options: ["File size", "Relevance weights between each token and every other token in the sequence", "Disk I/O", "Image resolution"], answer: 1, explanation: "Self-attention lets each token attend to contextually related tokens regardless of distance." },
          { q: "What does lowering LLM temperature (e.g., to 0.1) do?", options: ["Makes output more deterministic and focused", "Makes output completely random", "Doubles context length", "Disables tokenization"], answer: 0, explanation: "Low temperature sharpens the token probability distribution, reducing randomness." },
          { q: "Why do we split documents into overlapping chunks before storing in a vector DB?", options: ["To delete words", "To fit embedding limits and preserve context across chunk boundaries", "To encrypt text", "To avoid using embeddings"], answer: 1, explanation: "Chunking keeps passages focused for retrieval, and overlap prevents cutting ideas in half." },
          { q: "Which similarity metric is most commonly used to compare normalized text embeddings?", options: ["Cosine similarity", "Bubble sort", "Hamming weight", "Modulo"], answer: 0, explanation: "Cosine similarity measures the angle between embedding vectors, capturing semantic closeness." }
        ]
      },
      {
        icon: "🐳",
        difficulty: "Advanced",
        estimatedTime: "35-45 Hours",
        skillsGained: ["FastAPI", "Docker", "CI/CD", "Model Serving", "Monitoring"],
        expectedOutcome: "Containerize ML/LLM services with FastAPI and Docker, automate tests with CI/CD, and monitor latency and drift.",
        whatToLearn: [
          "Serving ML models via REST APIs using FastAPI & Pydantic validation",
          "Dockerfiles, multi-stage builds, and docker-compose",
          "CI/CD pipelines (GitHub Actions) for automated testing & linting",
          "Model versioning, logging, latency tracking, and data drift detection"
        ],
        learningOrder: [
          "1. Wrap a trained Scikit-Learn or PyTorch model in a FastAPI endpoint.",
          "2. Validate request/response schemas with Pydantic.",
          "3. Write a clean Dockerfile and run the API in a container.",
          "4. Set up GitHub Actions to run pytest on every push.",
          "5. Add structured logging and prediction drift monitoring."
        ],
        resourceLinks: [
          { type: "Docs", title: "FastAPI Official Documentation", url: "https://fastapi.tiangolo.com/" },
          { type: "Docs", title: "Docker Getting Started Guide", url: "https://docs.docker.com/get-started/" },
          { type: "Course", title: "ASPIREX DevOps Fundamentals", url: "#course-detail?id=devops-fundamentals" },
          { type: "Course", title: "Full Stack Deep Learning (Deployment)", url: "https://fullstackdeeplearning.com/" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "FastAPI Prediction Endpoint", desc: "Build /predict and /health endpoints with Pydantic schema validation." },
          { type: "Challenge", title: "Containerize & Benchmark", desc: "Dockerize your FastAPI app and measure p95 response latency." }
        ],
        miniProjects: [
          { title: "Dockerized ML Inference Microservice", desc: "Deploy a FastAPI model server with Docker, healthchecks, and GitHub Actions CI.", deliverables: "Repo with Dockerfile, tests, and CI workflow" }
        ],
        assessment: [
          { q: "Why is Pydantic used inside FastAPI model endpoints?", options: ["For CSS animations", "Automatic request/response data validation and OpenAPI docs", "To train CNNs faster", "To replace Docker"], answer: 1, explanation: "Pydantic validates incoming JSON types and generates interactive Swagger/OpenAPI docs." },
          { q: "What is the main advantage of containerizing an ML service with Docker?", options: ["Consistent environment across dev, CI, and production", "Eliminates all bugs in Python", "Makes models 100x smaller automatically", "Replaces Git"], answer: 0, explanation: "Docker packages code, dependencies, and runtime into a reproducible image." },
          { q: "What does 'data drift' mean in production MLOps?", options: ["Database disk is full", "Live input feature distributions shift away from training data distributions", "Docker container restarted", "API key expired"], answer: 1, explanation: "When real-world inputs change over time, model accuracy degrades unless monitored and retrained." },
          { q: "What is the purpose of a /health endpoint in a deployed ML API?", options: ["To train the model", "Allows load balancers and orchestrators to verify the service is alive", "To download datasets", "To clear browser cookies"], answer: 1, explanation: "Health checks let Kubernetes/cloud platforms route traffic only to healthy containers." },
          { q: "In CI/CD, what should run automatically on every Pull Request?", options: ["Manual server restarts", "Automated unit tests, linting, and build checks", "Deleting production DB", "Disabling auth"], answer: 1, explanation: "CI runs automated tests and checks to catch regressions before merging." }
        ]
      },
      {
        icon: "🏆",
        difficulty: "Advanced",
        estimatedTime: "40-50 Hours",
        skillsGained: ["End-to-End ML Systems", "ML System Design", "GitHub Portfolio", "Technical Interviews"],
        expectedOutcome: "Ship 2 polished end-to-end AI projects on GitHub and confidently clear ML engineering and system design interviews.",
        whatToLearn: [
          "End-to-end ML project architecture (data -> model -> API -> UI)",
          "Clean GitHub READMEs, architecture diagrams, and live demos",
          "ML System Design: recommendation systems, search ranking, RAG scaling",
          "Resume bullet quantification & AI/ML technical interview prep"
        ],
        learningOrder: [
          "1. Choose 2 high-impact projects (e.g., 1 Classical/DL + 1 GenAI/RAG).",
          "2. Deploy both with live demos and clean GitHub READMEs.",
          "3. Practice ML System Design case studies (latency, caching, evaluation).",
          "4. Complete ASPIREX AI Mock Interviews for ML Engineer roles."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX AI Mock Interview Hub", url: "#mockinterview" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" },
          { type: "Course", title: "ASPIREX Placement Preparation", url: "#course-detail?id=placement-preparation" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "ML System Design Whiteboard", desc: "Design a YouTube video recommendation pipeline from candidate generation to ranking." },
          { type: "MCQ", title: "AI Engineer Interview Prep", desc: "Practice explaining bias-variance, attention, and RAG tradeoffs concisely." }
        ],
        miniProjects: [
          { title: "Capstone Live AI Product", desc: "Full-stack deployed AI app with backend API, evaluation metrics, and architecture diagram.", deliverables: "Live URL + GitHub repo + 2-min demo" }
        ],
        assessment: [
          { q: "What makes an AI/ML GitHub project stand out to recruiters?", options: ["Only uploading raw unformatted .ipynb files", "Clear problem statement, evaluation metrics, reproducible setup, and live demo/API", "Hiding the README", "Using 500MB CSVs in git"], answer: 1, explanation: "Recruiters look for engineering rigor: clear metrics, clean code, and reproducibility." },
          { q: "In an ML System Design interview, what should you clarify FIRST?", options: ["Font color", "Business objective, constraints, scale/latency, and offline/online metrics", "Which IDE to use", "Exact hyperparameter values"], answer: 1, explanation: "Clarifying requirements, scale, and success metrics anchors the entire system design." },
          { q: "Why are two-stage architectures (retrieval + ranking) used in large-scale recommenders?", options: ["To use more RAM", "Fast candidate retrieval narrows millions of items before heavy ranking", "Because SQL cannot sort", "To avoid evaluation"], answer: 1, explanation: "Retrieval filters millions to hundreds quickly; ranking scores the top candidates accurately." },
          { q: "How should you describe an ML project on a resume?", options: ["List only library names", "State problem, approach, and quantified impact/metric (e.g., F1 improved by 14%)", "Write 3 paragraphs", "Omit outcomes"], answer: 1, explanation: "Quantified results demonstrate real engineering impact." },
          { q: "Which evaluation practice is critical before deploying an LLM feature?", options: ["Guessing", "Running a curated golden evaluation set for accuracy, latency, and grounding", "Removing all tests", "Using temperature=2.0"], answer: 1, explanation: "Golden eval sets catch regressions whenever prompts or models change." }
        ]
      }
    ],

    "Data Analyst": [
      {
        icon: "📑",
        difficulty: "Beginner",
        estimatedTime: "25-35 Hours",
        skillsGained: ["Excel Formulas", "Pivot Tables", "Power Query", "Descriptive Statistics"],
        expectedOutcome: "Clean messy spreadsheets with Power Query, build dynamic Pivot dashboards, and summarize KPIs statistically.",
        whatToLearn: [
          "Lookup functions: XLOOKUP, VLOOKUP, INDEX-MATCH",
          "Conditional logic & aggregations: SUMIFS, COUNTIFS, IFERROR",
          "Pivot Tables, Slicers, and Pivot Charts",
          "Power Query for repeatable data cleaning",
          "Descriptive statistics: mean, median, percentiles, standard deviation"
        ],
        learningOrder: [
          "1. Master XLOOKUP, INDEX-MATCH, and SUMIFS/COUNTIFS.",
          "2. Clean raw datasets using Power Query.",
          "3. Build interactive Pivot Tables with Slicers.",
          "4. Apply descriptive statistics to interpret business variance."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Data Analytics Bootcamp", url: "#courses" },
          { type: "Docs", title: "Microsoft Excel Functions Reference", url: "https://support.microsoft.com/en-us/excel" },
          { type: "Notes", title: "ASPIREX Study Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Sales KPI Pivot Dashboard", desc: "Summarize regional sales, YoY growth, and top-5 products using Pivot Tables." },
          { type: "MCQ", title: "Excel & Statistics Quiz", desc: "Test XLOOKUP, absolute references ($A$1), and standard deviation concepts." }
        ],
        miniProjects: [
          { title: "Retail Sales Executive Tracker", desc: "Automated Excel workbook with Power Query cleaning and interactive slicers.", deliverables: ".xlsx dashboard" }
        ],
        assessment: [
          { q: "Why is XLOOKUP generally preferred over VLOOKUP?", options: ["It only works on 10 rows", "It searches any direction, defaults to exact match, and doesn't break when columns are inserted", "It deletes duplicates automatically", "It requires Python"], answer: 1, explanation: "XLOOKUP is more flexible and resilient to column insertions than VLOOKUP." },
          { q: "What is Power Query in Excel used for?", options: ["Writing C++", "Extracting, transforming, and cleaning data repeatably (ETL)", "Sending emails", "Changing themes"], answer: 1, explanation: "Power Query records repeatable data transformation steps." },
          { q: "Which Excel symbol locks a cell reference when copying a formula?", options: ["#", "$", "@", "%"], answer: 1, explanation: "$ creates an absolute reference (e.g., $A$1)." },
          { q: "Which metric measures how spread out data points are around the mean?", options: ["Median", "Standard Deviation", "Mode", "Count"], answer: 1, explanation: "Standard deviation quantifies dispersion around the mean." },
          { q: "What do Slicers provide in an Excel Pivot dashboard?", options: ["Visual interactive filter buttons for Pivot Tables", "Random numbers", "SQL backups", "Macros only"], answer: 0, explanation: "Slicers let users filter Pivot Tables and Charts with one click." }
        ]
      },
      {
        icon: "🗄️",
        difficulty: "Beginner",
        estimatedTime: "40-50 Hours",
        skillsGained: ["SQL", "Joins", "Aggregations", "Window Functions", "CTEs"],
        expectedOutcome: "Write complex analytical SQL queries using multi-table joins, CTEs, and window functions for business reporting.",
        whatToLearn: [
          "SELECT, WHERE, ORDER BY, DISTINCT, LIMIT",
          "INNER, LEFT, RIGHT, and FULL OUTER JOINs",
          "GROUP BY, HAVING, CASE WHEN, and aggregate functions",
          "Common Table Expressions (CTEs) and subqueries",
          "Window functions: ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD, running totals"
        ],
        learningOrder: [
          "1. Master filtering, sorting, and basic aggregations (COUNT, SUM, AVG).",
          "2. Practice multi-table INNER and LEFT JOINs.",
          "3. Understand WHERE vs HAVING.",
          "4. Write readable queries using CTEs (WITH).",
          "5. Solve ranking and running-total problems with Window Functions."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX SQL Practice Tracker", url: "#practice" },
          { type: "Notes", title: "ASPIREX DBMS & SQL Joins Notes", url: "#notes" },
          { type: "Docs", title: "PostgreSQL Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Top-N per Category SQL Drills", desc: "Use DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)." },
          { type: "MCQ", title: "SQL Joins & Execution Order", desc: "Master SQL logical execution order (FROM -> WHERE -> GROUP BY -> HAVING -> SELECT)." }
        ],
        miniProjects: [
          { title: "E-Commerce Revenue & Cohort SQL Analysis", desc: "Analyze orders, repeat customers, and monthly retention using CTEs and window functions.", deliverables: "Annotated .sql analysis script" }
        ],
        assessment: [
          { q: "What is the key difference between WHERE and HAVING in SQL?", options: ["They are identical", "WHERE filters rows before grouping; HAVING filters groups after GROUP BY", "HAVING is faster for single rows", "WHERE only works on numbers"], answer: 1, explanation: "WHERE filters individual rows; HAVING filters aggregated groups." },
          { q: "Which window function assigns consecutive ranks without gaps for ties (1, 2, 2, 3)?", options: ["ROW_NUMBER()", "RANK()", "DENSE_RANK()", "NTILE()"], answer: 2, explanation: "DENSE_RANK() does not skip numbers after ties, unlike RANK()." },
          { q: "What does a LEFT JOIN return?", options: ["Only matching rows", "All rows from the left table and matching rows from the right (NULL if none)", "Cartesian product", "Only unmatched rows"], answer: 1, explanation: "LEFT JOIN preserves every row from the left table." },
          { q: "Why are CTEs (WITH clauses) recommended in analytical SQL?", options: ["They make complex multi-step queries modular and readable", "They replace primary keys", "They disable indexes", "They work only in Excel"], answer: 0, explanation: "CTEs break complex logic into named, readable steps." },
          { q: "Which clause is evaluated FIRST by the SQL engine?", options: ["SELECT", "FROM / JOIN", "ORDER BY", "LIMIT"], answer: 1, explanation: "SQL logically starts from FROM/JOIN to gather source rows before filtering and projecting." }
        ]
      },
      {
        icon: "🐍",
        difficulty: "Intermediate",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Python", "Pandas", "Matplotlib", "Seaborn", "EDA"],
        expectedOutcome: "Perform end-to-end Exploratory Data Analysis (EDA) in Python and communicate patterns with clear visualizations.",
        whatToLearn: [
          "Python data structures & Pandas DataFrame manipulation",
          "Handling missing values, duplicates, and data type conversions",
          "Merging, pivoting, and time-series resampling in Pandas",
          "Exploratory Data Analysis (EDA) & outlier detection",
          "Visual storytelling with Matplotlib and Seaborn"
        ],
        learningOrder: [
          "1. Load CSV/Excel/SQL data into Pandas DataFrames.",
          "2. Audit missing values, duplicates, and types (.info(), .describe()).",
          "3. Group, merge, and reshape datasets.",
          "4. Plot distributions, boxplots, and correlation heatmaps in Seaborn."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Data Analytics & Python", url: "#courses" },
          { type: "Docs", title: "Seaborn Gallery & Tutorials", url: "https://seaborn.pydata.org/tutorial.html" },
          { type: "Notes", title: "ASPIREX Python Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "EDA on Real Dataset", desc: "Find top drivers of customer churn using groupby and Seaborn plots." },
          { type: "Challenge", title: "Data Cleaning Pipeline", desc: "Standardize dates, currency strings, and missing values in a messy dataset." }
        ],
        miniProjects: [
          { title: "Flight Delays / Zomato EDA Report", desc: "Full exploratory analysis with 6+ publication-quality charts and actionable insights.", deliverables: "Jupyter notebook + insight summary" }
        ],
        assessment: [
          { q: "Which Pandas method gives count, mean, std, min, and quartiles for numeric columns?", options: ["df.head()", "df.describe()", "df.shape", "df.columns"], answer: 1, explanation: "df.describe() generates summary statistics for numeric columns." },
          { q: "Which chart is best for showing the distribution and outliers of a numeric variable?", options: ["Pie chart", "Boxplot or Histogram", "Radar chart", "Stacked area"], answer: 1, explanation: "Boxplots clearly display median, IQR, and outliers; histograms show distribution shape." },
          { q: "How do you combine two DataFrames on a shared key column in Pandas?", options: ["pd.merge(df1, df2, on='id')", "df1.split(df2)", "pd.sort(df1, df2)", "df1 + df2"], answer: 0, explanation: "pd.merge() performs SQL-style joins on DataFrames." },
          { q: "Which Seaborn plot visualizes pairwise correlations across numeric columns?", options: ["sns.heatmap(df.corr())", "sns.rugplot()", "sns.pie()", "sns.table()"], answer: 0, explanation: "A heatmap of df.corr() highlights positive and negative correlations." },
          { q: "What should you check BEFORE dropping all rows with any NaN?", options: ["Screen brightness", "Whether missingness is informative and how much data would be lost", "Font size", "CPU temperature"], answer: 1, explanation: "Blindly dropping NaNs can bias analysis or shrink sample size; imputation may be better." }
        ]
      },
      {
        icon: "📈",
        difficulty: "Intermediate",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Power BI", "Tableau", "Star Schema", "DAX", "Dashboard Design"],
        expectedOutcome: "Design star-schema data models, write DAX measures, and publish interactive executive dashboards.",
        whatToLearn: [
          "Data modeling: Fact tables vs Dimension tables (Star Schema)",
          "DAX basics: CALCULATE, SUMX, time-intelligence (YTD, MoM)",
          "Interactive filters, drill-throughs, and tooltips",
          "Visual hierarchy, KPI cards, and color accessibility"
        ],
        learningOrder: [
          "1. Connect multiple tables and build a clean Star Schema.",
          "2. Create calculated measures in DAX (avoid unnecessary calculated columns).",
          "3. Design KPI cards, trend lines, and breakdown visuals.",
          "4. Add slicers and drill-through pages for stakeholders."
        ],
        resourceLinks: [
          { type: "Docs", title: "Microsoft Power BI Guided Learning", url: "https://learn.microsoft.com/en-us/training/powerplatform/power-bi" },
          { type: "Course", title: "ASPIREX BI & Analytics", url: "#courses" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Star Schema Modeling", desc: "Convert a flat 30-column table into a Fact Sales + Dim Customer/Product/Date model." },
          { type: "MCQ", title: "DAX & BI Modeling Quiz", desc: "Test row context vs filter context and CALCULATE behavior." }
        ],
        miniProjects: [
          { title: "Executive Revenue & Profit Power BI Dashboard", desc: "Multi-page dashboard with YoY growth DAX measures and regional drill-downs.", deliverables: ".pbix file + screenshots" }
        ],
        assessment: [
          { q: "Why is a Star Schema preferred over a single giant flat table in Power BI?", options: ["It uses more colors", "Cleaner relationships, faster DAX aggregations, and less redundancy", "It disables slicers", "It only works offline"], answer: 1, explanation: "Separating fact and dimension tables optimizes VertiPaq compression and filter propagation." },
          { q: "Which DAX function modifies the filter context of an expression?", options: ["SUM()", "CALCULATE()", "AVERAGE()", "LEN()"], answer: 1, explanation: "CALCULATE() evaluates an expression in a modified filter context." },
          { q: "In BI tools, when should you use a Measure instead of a Calculated Column?", options: ["For dynamic aggregations that respond to user filters/slicers", "Never", "Only for text labels", "To store images"], answer: 0, explanation: "Measures compute dynamically at query time based on active filters." },
          { q: "What is a 'Fact Table' in dimensional modeling?", options: ["Stores descriptive attributes", "Stores quantitative events/transactions (sales, quantity) and foreign keys", "Stores CSS rules", "Stores user passwords"], answer: 1, explanation: "Fact tables hold numeric metrics and keys linking to dimension tables." },
          { q: "Which practice improves executive dashboard readability?", options: ["Putting 20 pie charts on one page", "Leading with top KPIs, limiting palette, and clear titles", "Using 3D tilted bars", "Hiding axis labels"], answer: 1, explanation: "Clean hierarchy and focused visuals help stakeholders grasp insights quickly." }
        ]
      },
      {
        icon: "💼",
        difficulty: "Intermediate",
        estimatedTime: "30-40 Hours",
        skillsGained: ["Business Metrics", "Cohort Analysis", "A/B Testing", "Storytelling"],
        expectedOutcome: "Translate ambiguous business questions into metrics, cohort analyses, and clear stakeholder recommendations.",
        whatToLearn: [
          "North Star metrics, funnels, conversion rates, and retention",
          "Customer Lifetime Value (CLV) & churn cohort analysis",
          "A/B testing basics: control/treatment, p-values, sample size",
          "Structuring executive presentations (Situation -> Insight -> Action)"
        ],
        learningOrder: [
          "1. Learn core SaaS & e-commerce metrics (CAC, LTV, Churn, AOV).",
          "2. Build a monthly cohort retention table.",
          "3. Analyze an A/B test result for statistical significance.",
          "4. Practice writing 1-page insight memos for non-technical leaders."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Case Studies & Analytics", url: "#courses" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Funnel Drop-off Investigation", desc: "Diagnose a 15% checkout drop-off across mobile vs desktop segments." }
        ],
        miniProjects: [
          { title: "SaaS Churn & Retention Case Study", desc: "Combine SQL + Python + slides to recommend 3 retention actions.", deliverables: "Slide deck + analysis notebook" }
        ],
        assessment: [
          { q: "What does a Cohort Retention Analysis show?", options: ["CPU speed", "How a group of users acquired in the same period continues engaging over time", "Database indexes", "Color contrast"], answer: 1, explanation: "Cohort analysis tracks retention across user signup cohorts over subsequent weeks/months." },
          { q: "If an A/B test has p-value = 0.02 at alpha = 0.05, what do we conclude?", options: ["The difference is statistically significant", "We must delete the data", "Sample size was zero", "Both variants are identical"], answer: 0, explanation: "p < 0.05 indicates the observed lift is unlikely due to random chance alone." },
          { q: "What is 'Simpson's Paradox' in data analysis?", options: ["A trend appearing in groups reverses when groups are combined", "A SQL syntax error", "A missing chart title", "A Power BI theme"], answer: 0, explanation: "Aggregating across confounding subgroups can reverse apparent trends." },
          { q: "When presenting to executives, what should come first?", options: ["Every SQL query line by line", "The key finding and recommended business action", "Package installation logs", "Raw CSV rows"], answer: 1, explanation: "Executives want the headline insight and business impact upfront." },
          { q: "Which metric measures the total net profit expected from a customer over their relationship?", options: ["Bounce rate", "Customer Lifetime Value (CLV / LTV)", "Pageviews", "Latency"], answer: 1, explanation: "CLV estimates total value generated per customer over their lifespan." }
        ]
      },
      {
        icon: "🎯",
        difficulty: "Advanced",
        estimatedTime: "30-40 Hours",
        skillsGained: ["Portfolio Publishing", "Live SQL Interviews", "Case Interviews", "Resume"],
        expectedOutcome: "Publish a strong Data Analyst portfolio and pass SQL, Python, BI, and case-study interview rounds.",
        whatToLearn: [
          "Publishing dashboards & notebooks on GitHub / NovyPro",
          "Timed live SQL & Pandas coding rounds",
          "Guesstimates & business case frameworks",
          "Behavioral & stakeholder communication interviews"
        ],
        learningOrder: [
          "1. Polish 3 end-to-end projects (SQL, Python EDA, Power BI).",
          "2. Practice timed SQL interview problems daily.",
          "3. Run mock behavioral and case interviews in ASPIREX."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX AI Mock Interview", url: "#mockinterview" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Timed 30-Min SQL Assessment", desc: "Solve 3 medium SQL window-function problems under time pressure." }
        ],
        miniProjects: [
          { title: "Public Data Analyst Portfolio Hub", desc: "GitHub README showcasing 3 case studies with business impact.", deliverables: "Live portfolio link" }
        ],
        assessment: [
          { q: "What should every Data Analyst portfolio project highlight?", options: ["Only code without context", "Business problem, dataset, methodology, and actionable insight", "Secret company data", "Blank dashboards"], answer: 1, explanation: "Hiring managers look for business framing and clear insights, not just charts." },
          { q: "In a live SQL interview, what should you do before typing?", options: ["Guess column names", "Clarify table grain, edge cases (NULLs, ties), and state your approach", "Skip GROUP BY", "Use SELECT * everywhere"], answer: 1, explanation: "Clarifying grain and edge cases prevents costly logic mistakes." },
          { q: "How do you handle a 'Why did metric X drop 10% yesterday?' case question?", options: ["Say it's a bug immediately", "Check data pipeline/logging first, then segment by platform, region, and funnel step", "Blame marketing", "Ignore it"], answer: 1, explanation: "Structured root-cause analysis rules out instrumentation issues before isolating segments." },
          { q: "Which resume bullet is strongest for a Data Analyst?", options: ["Used Excel and SQL", "Built automated SQL/Power BI churn dashboard reducing weekly reporting time by 6 hrs", "Knows Python", "Likes charts"], answer: 1, explanation: "Specific tools + measurable time/revenue impact is most compelling." },
          { q: "What is the STAR method used for?", options: ["Database indexing", "Structuring behavioral interview answers (Situation, Task, Action, Result)", "Sorting arrays", "Creating DAX measures"], answer: 1, explanation: "STAR keeps behavioral stories concise and result-oriented." }
        ]
      }
    ],

    "Java Developer": [
      {
        icon: "☕",
        difficulty: "Beginner",
        estimatedTime: "45-60 Hours",
        skillsGained: ["Core Java", "OOP", "JVM Memory", "SOLID Principles", "Exception Handling"],
        expectedOutcome: "Write clean, object-oriented Java programs with proper exception handling and a solid understanding of JVM memory.",
        whatToLearn: [
          "Java syntax, primitives vs wrapper classes, Strings & StringBuilder",
          "JVM architecture: ClassLoader, Heap vs Stack, Garbage Collection",
          "OOP pillars: Encapsulation, Inheritance, Polymorphism, Abstraction",
          "Interfaces vs Abstract classes & SOLID design principles",
          "Checked vs Unchecked exceptions & custom exception hierarchies"
        ],
        learningOrder: [
          "1. Master Java fundamentals, Strings, and immutability.",
          "2. Understand Stack vs Heap memory allocation.",
          "3. Apply OOP & SOLID principles in small class hierarchies.",
          "4. Practice try-with-resources and custom exceptions."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Java & Backend Course", url: "#courses" },
          { type: "Notes", title: "Java Core & OOP Handwritten Guide", url: "#notes" },
          { type: "Docs", title: "Oracle Java Tutorials", url: "https://docs.oracle.com/javase/tutorial/" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "OOP Library / Bank System", desc: "Model Accounts, SavingsAccount, CheckingAccount with polymorphism." },
          { type: "MCQ", title: "JVM & OOP Deep Dive", desc: "Test == vs .equals(), final/finally/finalize, and method overriding." }
        ],
        miniProjects: [
          { title: "Console Banking & Transaction System", desc: "OOP-driven banking app with custom InsufficientFundsException and audit log.", deliverables: "Java project with clean package structure" }
        ],
        assessment: [
          { q: "Where are Java objects allocated at runtime?", options: ["Stack", "Heap", "CPU L1 cache only", "Method Area only"], answer: 1, explanation: "Objects live on the Heap; local primitives and object references live on the Stack." },
          { q: "What is the difference between == and .equals() for Java Strings?", options: ["No difference", "== compares references; .equals() compares character content", ".equals() compares memory addresses", "== is only for ints"], answer: 1, explanation: "Always use .equals() to compare String values." },
          { q: "Which SOLID principle states a class should have only one reason to change?", options: ["Open-Closed", "Single Responsibility Principle (SRP)", "Liskov Substitution", "Dependency Inversion"], answer: 1, explanation: "SRP keeps classes focused on a single responsibility." },
          { q: "Which keyword prevents a method from being overridden in a subclass?", options: ["static", "final", "abstract", "volatile"], answer: 1, explanation: "Marking a method final prevents subclasses from overriding it." },
          { q: "What is a checked exception in Java?", options: ["RuntimeException", "An exception checked at compile-time (must be caught or declared with throws)", "OutOfMemoryError", "Syntax error"], answer: 1, explanation: "Checked exceptions (like IOException) must be handled or declared." }
        ]
      },
      {
        icon: "🧩",
        difficulty: "Intermediate",
        estimatedTime: "50-65 Hours",
        skillsGained: ["Java Collections", "HashMap Internals", "Java 8 Streams", "Generics", "DSA"],
        expectedOutcome: "Choose optimal Java Collections, write expressive Java 8 Stream pipelines, and solve placement DSA problems.",
        whatToLearn: [
          "ArrayList vs LinkedList, HashSet, TreeSet",
          "HashMap internal working (hashing, buckets, treeification in Java 8)",
          "Generics, Comparable vs Comparator",
          "Java 8+ Lambdas, Functional Interfaces, Optional, and Streams API",
          "Core DSA patterns: Two Pointers, Sliding Window, Trees, Graphs"
        ],
        learningOrder: [
          "1. Compare time complexities of List, Set, and Map implementations.",
          "2. Study HashMap equals/hashCode contract.",
          "3. Refactor loops using Streams (map, filter, collect) and Optional.",
          "4. Solve 50+ curated DSA problems in Java on ASPIREX Practice."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX DSA Practice Tracker", url: "#practice" },
          { type: "Notes", title: "DSA & Java Collections Notes", url: "#notes" },
          { type: "Docs", title: "Java Stream API Docs", url: "https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Streams & Grouping Exercises", desc: "Group employees by department and find highest salary using Collectors." },
          { type: "Coding", title: "Top 30 Java DSA Problems", desc: "Solve Two Sum, Valid Anagram, LRU Cache, and Merge Intervals." }
        ],
        miniProjects: [
          { title: "In-Memory LRU Cache & Task Scheduler", desc: "Implement an O(1) LRU cache using HashMap + Doubly Linked List.", deliverables: "Java classes + JUnit tests" }
        ],
        assessment: [
          { q: "What is the average time complexity of HashMap.get()?", options: ["O(n)", "O(1)", "O(n log n)", "O(n^2)"], answer: 1, explanation: "With a good hash function, HashMap lookup is O(1) average." },
          { q: "If two Java objects are equal according to .equals(), what must be true about hashCode()?", options: ["They must have different hashCodes", "They MUST return the same hashCode()", "hashCode() must be 0", "Not related"], answer: 1, explanation: "Equal objects must produce identical hashCodes for HashMap/HashSet to work." },
          { q: "Which Java 8 class helps avoid NullPointerException cleanly?", options: ["Scanner", "Optional<T>", "Vector", "StringBuffer"], answer: 1, explanation: "Optional<T> explicitly models a value that may or may not be present." },
          { q: "In Java Streams, which operation is terminal (triggers execution)?", options: ["filter()", "map()", "collect()", "sorted()"], answer: 2, explanation: "filter/map/sorted are lazy intermediate ops; collect() is terminal." },
          { q: "Which collection maintains sorted key order in O(log n)?", options: ["HashMap", "TreeMap", "ArrayList", "LinkedHashSet"], answer: 1, explanation: "TreeMap uses a Red-Black tree to keep keys sorted." }
        ]
      },
      {
        icon: "🗃️",
        difficulty: "Intermediate",
        estimatedTime: "35-45 Hours",
        skillsGained: ["PostgreSQL", "JDBC", "Hibernate", "JPA", "Transactions"],
        expectedOutcome: "Model normalized relational schemas and persist Java entities cleanly with JPA/Hibernate.",
        whatToLearn: [
          "Relational DB modeling, 1NF/2NF/3NF normalization, and ACID",
          "JDBC connections, PreparedStatement (preventing SQL injection)",
          "JPA / Hibernate: @Entity, @OneToMany, @ManyToOne, FetchType",
          "N+1 query problem & @Transactional management"
        ],
        learningOrder: [
          "1. Design normalized tables with foreign keys in PostgreSQL.",
          "2. Write parameterized queries using JDBC PreparedStatement.",
          "3. Map Java entities with JPA annotations.",
          "4. Diagnose and fix N+1 queries using JOIN FETCH."
        ],
        resourceLinks: [
          { type: "Notes", title: "ASPIREX DBMS & SQL Notes", url: "#notes" },
          { type: "Docs", title: "Hibernate ORM Documentation", url: "https://hibernate.org/orm/documentation/" }
        ],
        practiceSuggestions: [
          { type: "MCQ", title: "ACID & Hibernate Fetch Quiz", desc: "Compare LAZY vs EAGER fetching and isolation levels." }
        ],
        miniProjects: [
          { title: "Student Course Enrollment Persistence Layer", desc: "JPA entities for Students, Courses, and Enrollments with PostgreSQL.", deliverables: "Entity classes + schema.sql" }
        ],
        assessment: [
          { q: "Why should you always use PreparedStatement instead of string concatenation in JDBC?", options: ["It looks nicer", "Prevents SQL injection and allows query plan caching", "Removes primary keys", "Disables transactions"], answer: 1, explanation: "PreparedStatement binds parameters safely, preventing SQL injection." },
          { q: "What is the 'N+1 query problem' in Hibernate/JPA?", options: ["1 query for parent entities triggers N extra queries for lazy child collections", "Adding 1 to primary keys", "Syntax error in SQL", "Using 2 databases"], answer: 0, explanation: "Fetching N child lists lazily in a loop causes N+1 round-trips; JOIN FETCH solves it." },
          { q: "What does the 'A' in ACID stand for?", options: ["Availability", "Atomicity (all-or-nothing transaction)", "Authorization", "Abstraction"], answer: 1, explanation: "Atomicity ensures a transaction either commits completely or rolls back." },
          { q: "Which JPA annotation marks a class as a database table?", options: ["@Service", "@Entity", "@Controller", "@Bean"], answer: 1, explanation: "@Entity maps a Java class to a relational table." },
          { q: "What is the recommended default FetchType for @OneToMany associations?", options: ["EAGER", "LAZY", "NONE", "AUTO_COMMIT"], answer: 1, explanation: "LAZY avoids loading huge child collections unnecessarily." }
        ]
      },
      {
        icon: "🚀",
        difficulty: "Intermediate",
        estimatedTime: "50-65 Hours",
        skillsGained: ["Spring Boot", "REST APIs", "Spring Security", "JWT", "Validation"],
        expectedOutcome: "Build production-ready, JWT-secured RESTful APIs with Spring Boot, layered architecture, and global exception handling.",
        whatToLearn: [
          "Spring IoC container, Dependency Injection, @RestController, @Service, @Repository",
          "RESTful API design, DTOs, Bean Validation (@Valid), and ResponseEntity",
          "Global exception handling with @RestControllerAdvice",
          "Spring Security & stateless JWT authentication"
        ],
        learningOrder: [
          "1. Scaffold a Spring Boot app with Web, JPA, and Validation starters.",
          "2. Build CRUD REST endpoints using Controller -> Service -> Repository.",
          "3. Add DTOs and @RestControllerAdvice error responses.",
          "4. Secure endpoints with Spring Security + JWT filter."
        ],
        resourceLinks: [
          { type: "Docs", title: "Spring Boot Official Guides", url: "https://spring.io/guides" },
          { type: "Course", title: "ASPIREX Java Backend Track", url: "#courses" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "REST API with Validation", desc: "Create POST /api/students with @Valid DTO and 400 error handler." }
        ],
        miniProjects: [
          { title: "JWT-Authenticated Task Manager API", desc: "Spring Boot REST API with role-based auth, PostgreSQL, and Swagger docs.", deliverables: "Spring Boot repo + Postman collection" }
        ],
        assessment: [
          { q: "Which Spring annotation injects a dependency via constructor or field?", options: ["@Entity", "@Autowired (or constructor injection)", "@GetMapping", "@Table"], answer: 1, explanation: "Constructor injection (with or without @Autowired) is the best practice in Spring." },
          { q: "Why should Controllers return DTOs instead of raw JPA @Entity objects?", options: ["To hide sensitive fields (e.g. passwordHash) and decouple API from DB schema", "DTOs are required by HTTP", "Entities cannot be JSON", "To disable validation"], answer: 0, explanation: "DTOs prevent accidental data leaks and circular serialization issues." },
          { q: "Where should centralized REST error handling live in Spring Boot?", options: ["Inside main()", "@RestControllerAdvice", "application.properties", "index.html"], answer: 1, explanation: "@RestControllerAdvice + @ExceptionHandler formats errors consistently." },
          { q: "Which HTTP status code is appropriate when a resource is successfully created via POST?", options: ["200 or 201 Created", "404 Not Found", "500 Internal Server Error", "302"], answer: 0, explanation: "201 Created is the standard status for newly created resources." },
          { q: "Why is JWT authentication called 'stateless'?", options: ["It uses no network", "Session claims are verified cryptographically from the token without server-side session state", "Passwords are stored in plain text", "It expires never"], answer: 1, explanation: "The server validates the signed token directly without storing session state in memory." }
        ]
      },
      {
        icon: "⚙️",
        difficulty: "Advanced",
        estimatedTime: "40-50 Hours",
        skillsGained: ["Microservices", "Redis", "Message Queues", "Load Balancing", "System Design"],
        expectedOutcome: "Design scalable Java microservices using Redis caching, async messaging, and resilience patterns.",
        whatToLearn: [
          "Monolith vs Microservices tradeoffs",
          "Synchronous (REST/OpenFeign) vs Asynchronous (Kafka/RabbitMQ)",
          "Redis caching strategies (Cache-Aside) & rate limiting",
          "API Gateway, Load Balancing, and Circuit Breakers (Resilience4j)"
        ],
        learningOrder: [
          "1. Understand service boundaries and database-per-service.",
          "2. Add Redis caching to reduce database load.",
          "3. Decouple notifications using a message queue.",
          "4. Study Circuit Breakers and API Gateways."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX System Design", url: "#courses" },
          { type: "Docs", title: "Spring Cloud Documentation", url: "https://spring.io/projects/spring-cloud" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Design URL Shortener in Java", desc: "Outline hashing, Redis cache, and DB sharding." }
        ],
        miniProjects: [
          { title: "Order + Notification Microservice Pair", desc: "Order service publishes events to a queue consumed by Notification service.", deliverables: "Docker-compose multi-service repo" }
        ],
        assessment: [
          { q: "What problem does a Circuit Breaker pattern prevent in microservices?", options: ["CSS bugs", "Cascading failures when a downstream service is slow or down", "SQL syntax errors", "Port conflicts"], answer: 1, explanation: "Circuit breakers fail fast when downstream services are unhealthy, protecting resources." },
          { q: "In Cache-Aside with Redis, what happens on a cache miss?", options: ["Return 500", "Read from DB, store in Redis with TTL, and return data", "Restart Redis", "Delete the DB"], answer: 1, explanation: "Cache-Aside populates the cache lazily on a miss." },
          { q: "Why use Kafka/RabbitMQ between services instead of direct HTTP calls?", options: ["Decoupling, buffering traffic spikes, and async processing", "It removes JSON", "It is synchronous only", "To avoid using Java"], answer: 0, explanation: "Message queues decouple producers and consumers and absorb load spikes." },
          { q: "What is the role of an API Gateway?", options: ["Compile Java", "Single entry point handling routing, auth, and rate limiting", "Store binary files", "Replace PostgreSQL"], answer: 1, explanation: "API Gateways centralize cross-cutting concerns like auth and routing." },
          { q: "What does horizontal scaling mean?", options: ["Buying a bigger single CPU", "Adding more server instances behind a load balancer", "Increasing screen width", "Using bigger fonts"], answer: 1, explanation: "Horizontal scaling adds more nodes to distribute load." }
        ]
      },
      {
        icon: "🏆",
        difficulty: "Advanced",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Enterprise Project", "Docker", "Java Interviews", "System Design"],
        expectedOutcome: "Ship an enterprise Spring Boot project with Docker and pass Java backend placement interviews.",
        whatToLearn: [
          "End-to-end E-Commerce / FinTech Spring Boot backend",
          "Dockerizing Spring Boot + PostgreSQL + Redis",
          "Common Java & Spring Boot interview questions",
          "Mock technical & HR interviews"
        ],
        learningOrder: [
          "1. Finalize your capstone Spring Boot project with tests & Docker.",
          "2. Review top 50 Java + Spring Boot interview questions.",
          "3. Practice live coding & system design in ASPIREX AI Mock Interview."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX AI Mock Interview", url: "#mockinterview" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Full Mock Interview", desc: "Run a Medium/Hard Java Backend interview in the AI Interview Hub." }
        ],
        miniProjects: [
          { title: "Production E-Commerce Backend", desc: "Auth, product catalog, cart, order state machine, and Docker setup.", deliverables: "GitHub repo + Swagger docs" }
        ],
        assessment: [
          { q: "Which Java feature allows safe concurrent updates without locking the entire Map?", options: ["HashMap", "ConcurrentHashMap", "ArrayList", "Vector"], answer: 1, explanation: "ConcurrentHashMap uses fine-grained bucket/CAS locking for thread safety." },
          { q: "What does @Transactional do in Spring?", options: ["Creates a REST endpoint", "Wraps a method in a database transaction, rolling back on runtime exceptions", "Starts Docker", "Minifies JS"], answer: 1, explanation: "@Transactional manages commit/rollback boundaries automatically." },
          { q: "What is the purpose of multi-stage Docker builds for Spring Boot?", options: ["Include source code in prod", "Compile with JDK in stage 1 and ship only the JAR on a slim JRE in stage 2", "Disable HTTPS", "Skip tests"], answer: 1, explanation: "Multi-stage builds produce much smaller, more secure production images." },
          { q: "In Spring Boot, what is Actuator used for?", options: ["3D rendering", "Production health, metrics, and monitoring endpoints", "Database migrations", "HTML templating"], answer: 1, explanation: "Spring Boot Actuator exposes /actuator/health and metrics." },
          { q: "How do you prevent race conditions when two users buy the last item simultaneously?", options: ["Ignore it", "Use database transactions with optimistic/pessimistic locking", "Use global JS variables", "Clear browser cache"], answer: 1, explanation: "DB locking ensures inventory never goes negative under concurrency." }
        ]
      }
    ],

    "Python Backend": [
      {
        icon: "🐍",
        difficulty: "Beginner",
        estimatedTime: "40-50 Hours",
        skillsGained: ["Python OOP", "Decorators", "Context Managers", "Type Hints", "Pytest"],
        expectedOutcome: "Write modular, type-hinted, well-tested Python code using OOP, decorators, and generators.",
        whatToLearn: [
          "Python memory model: mutable vs immutable types, references",
          "OOP, dataclasses, and magic/dunder methods",
          "Decorators, generators, and custom context managers (with)",
          "Type hints (typing), virtual environments (venv), and pytest"
        ],
        learningOrder: [
          "1. Master mutable vs immutable behavior (lists vs tuples, default args).",
          "2. Build classes with dataclasses and dunder methods.",
          "3. Write reusable decorators and context managers.",
          "4. Add type hints and pytest unit tests."
        ],
        resourceLinks: [
          { type: "Course", title: "ASPIREX Python Course", url: "#courses" },
          { type: "Docs", title: "Python Official Docs", url: "https://docs.python.org/3/" },
          { type: "Notes", title: "ASPIREX Python Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Timing Decorator & File Context Manager", desc: "Write a @timer decorator and a safe file-lock context manager." },
          { type: "MCQ", title: "Python Internals Quiz", desc: "Test GIL, shallow vs deep copy, and generator memory efficiency." }
        ],
        miniProjects: [
          { title: "CLI Expense Tracker Package", desc: "Modular Python package with dataclasses, JSON persistence, and pytest suite.", deliverables: "GitHub repo with passing pytest" }
        ],
        assessment: [
          { q: "Why is using a mutable default argument like def f(items=[]): dangerous in Python?", options: ["Syntax error", "The same list object is shared across all calls to f()", "It runs too fast", "Python deletes it"], answer: 1, explanation: "Default arguments are evaluated once at function definition; use None instead." },
          { q: "What is the main advantage of a Python generator (yield) over returning a full list?", options: ["Lazy evaluation uses O(1) memory for large sequences", "It sorts automatically", "It uses multiple GPUs", "It disables exceptions"], answer: 0, explanation: "Generators yield one item at a time without materializing the whole sequence in RAM." },
          { q: "What does a context manager ('with' statement) guarantee?", options: ["Faster loops", "Cleanup code (__exit__) runs even if an exception occurs", "Global variables", "Multi-threading"], answer: 1, explanation: "Context managers reliably release resources like files or DB connections." },
          { q: "Which Python library is standard for writing unit tests?", options: ["NumPy", "pytest", "Flask", "Pillow"], answer: 1, explanation: "pytest is the industry-standard Python testing framework." },
          { q: "What does a decorator do in Python?", options: ["Adds CSS", "Wraps a function/class to extend behavior without modifying its source", "Compiles C++", "Deletes modules"], answer: 1, explanation: "Decorators take a callable and return an enhanced callable." }
        ]
      },
      {
        icon: "🐧",
        difficulty: "Beginner",
        estimatedTime: "25-35 Hours",
        skillsGained: ["Linux CLI", "Bash", "Git", "SSH", "Process Management"],
        expectedOutcome: "Navigate Linux servers confidently, automate tasks with shell pipes, and manage Git branches cleanly.",
        whatToLearn: [
          "Linux filesystem, permissions (chmod/chown), and processes (ps, kill)",
          "Pipes, grep, awk, sed, curl, and environment variables",
          "Git branching, merging, rebasing, and resolving conflicts",
          "SSH keys, ports, and systemd basics"
        ],
        learningOrder: [
          "1. Practice cd, ls, grep, find, and pipe chains.",
          "2. Understand file permissions and .env variables.",
          "3. Master git checkout -b, merge, rebase, and PR workflows."
        ],
        resourceLinks: [
          { type: "Docs", title: "Pro Git Book (Free)", url: "https://git-scm.com/book/en/v2" },
          { type: "Docs", title: "Linux Command Line Guide", url: "https://linuxcommand.org/" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Log File Grep & Count", desc: "Extract top 5 IP addresses from an access log using grep/sort/uniq." }
        ],
        miniProjects: [
          { title: "Automated Server Health Check Bash Script", desc: "Check disk, memory, and HTTP endpoint status with exit codes.", deliverables: "healthcheck.sh" }
        ],
        assessment: [
          { q: "Which command searches for a text pattern inside files recursively?", options: ["ls -la", "grep -rn 'pattern' .", "mkdir", "chmod"], answer: 1, explanation: "grep -rn searches recursively with line numbers." },
          { q: "What is the difference between git merge and git rebase?", options: ["No difference", "merge creates a merge commit preserving history; rebase replays commits onto a new base", "rebase deletes the repo", "merge is only for Python"], answer: 1, explanation: "Rebase creates linear history; merge preserves branch topology." },
          { q: "What does chmod 600 ~/.ssh/id_rsa do?", options: ["Allows everyone to read the key", "Restricts read/write strictly to the owner (required by SSH)", "Deletes the key", "Runs Python"], answer: 1, explanation: "600 gives owner read+write and no permissions to group/others." },
          { q: "Which operator sends the stdout of one command into the stdin of the next?", options: ["|", "&&", ";", ">>"], answer: 0, explanation: "The pipe | connects stdout of the left command to stdin of the right." },
          { q: "Why should .env files NEVER be committed to Git?", options: ["They are too big", "They contain secret API keys and database credentials", "Git cannot read text", "They break CSS"], answer: 1, explanation: "Secrets in Git history can be leaked; keep .env in .gitignore." }
        ]
      },
      {
        icon: "⚡",
        difficulty: "Intermediate",
        estimatedTime: "45-55 Hours",
        skillsGained: ["FastAPI", "Django REST", "Async/Await", "Pydantic", "JWT Auth"],
        expectedOutcome: "Build high-performance, async Python REST APIs with FastAPI/Django, Pydantic validation, and JWT security.",
        whatToLearn: [
          "HTTP methods, status codes, REST conventions, and CORS",
          "FastAPI routing, dependency injection, and Pydantic models",
          "Async/await concurrency for I/O-bound workloads",
          "Django ORM & migrations vs SQLAlchemy",
          "JWT authentication & password hashing (bcrypt/argon2/scrypt)"
        ],
        learningOrder: [
          "1. Build CRUD endpoints in FastAPI with Pydantic schemas.",
          "2. Connect PostgreSQL via SQLAlchemy / Django ORM.",
          "3. Implement /register, /login, and JWT dependency guards.",
          "4. Write integration tests with FastAPI TestClient."
        ],
        resourceLinks: [
          { type: "Docs", title: "FastAPI Official Tutorial", url: "https://fastapi.tiangolo.com/tutorial/" },
          { type: "Course", title: "ASPIREX Python Backend Track", url: "#courses" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Auth-Protected Notes API", desc: "Build CRUD endpoints where users can only access their own notes." }
        ],
        miniProjects: [
          { title: "FastAPI Job Board & Auth Backend", desc: "Async FastAPI + PostgreSQL + JWT auth + pytest suite.", deliverables: "GitHub repo + OpenAPI docs" }
        ],
        assessment: [
          { q: "Why is async/await beneficial in FastAPI for database/API calls?", options: ["It speeds up CPU math", "The event loop can handle other requests while waiting on I/O", "It disables validation", "It removes HTTP"], answer: 1, explanation: "Async I/O prevents blocking worker threads while waiting on network/DB." },
          { q: "What does Pydantic do automatically in FastAPI?", options: ["Draws charts", "Validates/parses request bodies and serializes responses", "Manages Docker", "Runs CSS"], answer: 1, explanation: "Pydantic enforces types and returns clear 422 validation errors." },
          { q: "How should user passwords be stored in the database?", options: ["Plain text", "Salted slow cryptographic hash (e.g. bcrypt/argon2/scrypt)", "Base64", "MD5 without salt"], answer: 1, explanation: "Slow salted hashes protect passwords even if the DB leaks." },
          { q: "What HTTP status code should an endpoint return when a valid token is missing?", options: ["200 OK", "401 Unauthorized", "404 Not Found", "201 Created"], answer: 1, explanation: "401 indicates missing or invalid authentication." },
          { q: "What is CORS?", options: ["A Python loop", "Browser security mechanism controlling cross-origin HTTP requests", "A SQL join", "A Docker command"], answer: 1, explanation: "CORS headers tell browsers which external origins may call your API." }
        ]
      },
      {
        icon: "⚡",
        difficulty: "Intermediate",
        estimatedTime: "35-45 Hours",
        skillsGained: ["PostgreSQL Indexing", "Redis Caching", "Celery", "Message Queues"],
        expectedOutcome: "Optimize SQL queries with indexes, add Redis caching with TTL, and offload heavy work to Celery queues.",
        whatToLearn: [
          "PostgreSQL B-Tree indexes & EXPLAIN ANALYZE",
          "Redis data structures, TTL caching, and rate limiting",
          "Background task queues with Celery + Redis broker",
          "Idempotency & retry strategies for background jobs"
        ],
        learningOrder: [
          "1. Profile slow SQL queries using EXPLAIN ANALYZE and add indexes.",
          "2. Cache expensive read endpoints in Redis with TTL.",
          "3. Offload email/PDF generation to a Celery worker."
        ],
        resourceLinks: [
          { type: "Docs", title: "Redis Official Docs", url: "https://redis.io/docs/" },
          { type: "Notes", title: "ASPIREX DBMS Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Redis Rate Limiter", desc: "Implement a sliding-window or fixed-window rate limiter in Redis." }
        ],
        miniProjects: [
          { title: "Async Report Generator with Celery & Redis", desc: "API queues report job, Celery processes it, Redis caches status.", deliverables: "FastAPI + Celery + Redis repo" }
        ],
        assessment: [
          { q: "What does EXPLAIN ANALYZE in PostgreSQL show?", options: ["User passwords", "The actual query execution plan, index usage, and timing", "Python imports", "CSS rules"], answer: 1, explanation: "EXPLAIN ANALYZE reveals Seq Scans vs Index Scans and bottlenecks." },
          { q: "Why set a TTL (Time To Live) on Redis cache keys?", options: ["To prevent stale data forever and bound memory usage", "To slow down Redis", "To delete PostgreSQL", "To disable JSON"], answer: 0, explanation: "TTL automatically expires cached entries so stale data refreshes." },
          { q: "When should you offload a task to Celery instead of running it inside the HTTP request?", options: ["For fast 2ms lookups", "For slow tasks like sending emails, resizing video, or bulk exports", "Never", "For health checks"], answer: 1, explanation: "Offloading slow work keeps HTTP response times fast and avoids timeouts." },
          { q: "What is a downside of adding too many indexes on a write-heavy table?", options: ["Reads get slower", "INSERT/UPDATE/DELETE become slower because indexes must also be updated", "SQL stops working", "JSON breaks"], answer: 1, explanation: "Indexes speed up reads at the cost of write overhead and storage." },
          { q: "What does 'idempotent' mean for a background job or API?", options: ["Running it multiple times produces the same final state without duplicate side effects", "It fails on retry", "It runs only once per year", "It has no inputs"], answer: 0, explanation: "Idempotency makes retries safe." }
        ]
      },
      {
        icon: "🐳",
        difficulty: "Advanced",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Docker", "Docker Compose", "GitHub Actions", "Cloud Deployment"],
        expectedOutcome: "Package multi-container Python backends with Docker Compose, automate CI/CD, and deploy to the cloud.",
        whatToLearn: [
          "Dockerfiles, .dockerignore, non-root users, and Gunicorn/Uvicorn",
          "Docker Compose for API + Postgres + Redis local stacks",
          "GitHub Actions CI: pytest, flake8/ruff, Docker build",
          "Cloud deployment (AWS/Render/Railway) & environment secrets"
        ],
        learningOrder: [
          "1. Write a clean Dockerfile using python:3.12-slim.",
          "2. Orchestrate FastAPI + Postgres + Redis with docker-compose.yml.",
          "3. Automate pytest in GitHub Actions.",
          "4. Deploy live with HTTPS and managed database."
        ],
        resourceLinks: [
          { type: "Docs", title: "Docker Compose Docs", url: "https://docs.docker.com/compose/" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Zero-to-Live Cloud Deploy", desc: "Deploy your containerized FastAPI + Postgres app to a cloud host." }
        ],
        miniProjects: [
          { title: "Production Dockerized Backend Stack", desc: "Full docker-compose stack with healthchecks, migrations, and CI.", deliverables: "Live URL + GitHub Actions green badge" }
        ],
        assessment: [
          { q: "Why run Uvicorn behind Gunicorn (or multiple workers) in production?", options: ["To use more CSS", "Process management, worker restarts, and multi-core CPU utilization", "To disable async", "To replace Linux"], answer: 1, explanation: "Multiple worker processes utilize multiple CPU cores and auto-recover crashed workers." },
          { q: "What is the purpose of a .dockerignore file?", options: ["Ignore bugs", "Exclude .venv, .git, and secrets from the Docker build context", "Delete containers", "Format Python"], answer: 1, explanation: ".dockerignore keeps images small, builds fast, and prevents leaking secrets." },
          { q: "How do containers in the same docker-compose network reach each other?", options: ["By service name (e.g., postgres:5432)", "Only via public internet", "By MAC address", "They cannot"], answer: 0, explanation: "Docker Compose provides internal DNS resolution by service name." },
          { q: "Where should production database URLs and secrets be configured?", options: ["Hardcoded in app.py", "Platform environment variables / secret manager", "README.md", "Frontend JS"], answer: 1, explanation: "Inject secrets via environment variables, never in source code." },
          { q: "What does a database migration tool (like Alembic) do?", options: ["Deletes data", "Tracks and applies incremental schema changes safely across environments", "Minifies JS", "Creates Dockerfiles"], answer: 1, explanation: "Migrations version-control SQL schema changes." }
        ]
      },
      {
        icon: "🏆",
        difficulty: "Advanced",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Scalable APIs", "API Security", "Backend System Design", "Interviews"],
        expectedOutcome: "Deliver a high-throughput Python backend capstone and ace backend engineering interviews.",
        whatToLearn: [
          "High-throughput API design, pagination, rate limiting, and observability",
          "OWASP API security basics (injection, broken auth, rate limits)",
          "Backend system design & Python technical interviews"
        ],
        learningOrder: [
          "1. Add cursor pagination, rate limiting, and structured logs to your capstone.",
          "2. Review OWASP API Top 10.",
          "3. Practice backend interviews in ASPIREX AI Mock Interview."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX AI Mock Interview", url: "#mockinterview" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Backend System Design Mock", desc: "Design a rate-limited notification & webhook delivery system." }
        ],
        miniProjects: [
          { title: "Scalable URL Shortener / Payment Webhook API", desc: "High-throughput FastAPI + Redis + Postgres capstone.", deliverables: "Live API + load test results" }
        ],
        assessment: [
          { q: "Why is cursor-based pagination preferred over OFFSET pagination on huge tables?", options: ["OFFSET scans and discards all preceding rows, getting slower at high pages", "Cursor pagination uses no indexes", "OFFSET is deprecated in HTTP", "Cursors require GraphQL"], answer: 0, explanation: "Keyset/cursor pagination uses indexed WHERE clauses for constant-time paging." },
          { q: "What does HTTP 429 Too Many Requests mean?", options: ["Server crashed", "Client exceeded the API rate limit", "Resource created", "Invalid JSON"], answer: 1, explanation: "429 signals rate limiting is active." },
          { q: "How does Python's GIL affect CPU-bound vs I/O-bound workloads?", options: ["Blocks I/O completely", "Limits single-process multi-threading for CPU-bound Python code, while I/O releases the GIL", "Speeds up CPU loops", "Only exists in Java"], answer: 1, explanation: "Use multiprocessing for CPU-bound work; async/threads work well for I/O." },
          { q: "What is structured logging (JSON logs)?", options: ["Printing random emojis", "Emitting machine-parseable key-value logs for search/alerting", "Hiding errors", "Writing logs to HTML"], answer: 1, explanation: "JSON logs make filtering by requestId, userId, and latency easy in log tools." },
          { q: "Which OWASP risk occurs when a user can access /api/orders/102 belonging to another user?", options: ["CSS injection", "Broken Object Level Authorization (BOLA / IDOR)", "XSS", "CORS"], answer: 1, explanation: "Always verify resource ownership against the authenticated user on the server." }
        ]
      }
    ],

    "Placement Ready": [
      {
        icon: "🧮",
        difficulty: "Beginner",
        estimatedTime: "25-35 Hours",
        skillsGained: ["Quantitative Aptitude", "Logical Reasoning", "Speed Math", "Timed Accuracy"],
        expectedOutcome: "Clear campus Online Assessment (OA) aptitude & reasoning cutoffs with speed and high accuracy.",
        whatToLearn: [
          "Percentages, Profit & Loss, Ratio & Proportion",
          "Time, Speed & Distance, Time & Work, Pipes & Cisterns",
          "Permutations, Combinations & Probability",
          "Blood relations, Syllogisms, Seating arrangements, Data Interpretation"
        ],
        learningOrder: [
          "1. Memorize fraction-to-percentage shortcuts (1/2 to 1/16).",
          "2. Master Time-Work and Speed-Distance ratio methods.",
          "3. Practice Syllogisms and Seating Arrangements daily.",
          "4. Take timed 20-minute Aptitude Mock Tests."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX Aptitude Mock Tests", url: "#mocktests" },
          { type: "Course", title: "ASPIREX Placement Course", url: "#courses" }
        ],
        practiceSuggestions: [
          { type: "MCQ", title: "Daily 15-Min Speed Aptitude", desc: "Solve 15 mixed quantitative questions without a calculator." }
        ],
        miniProjects: [
          { title: "Personal Formula & Shortcut Cheat Sheet", desc: "Compile your high-frequency aptitude formulas and mistake log.", deliverables: "1-page revision sheet" }
        ],
        assessment: [
          { q: "A train 150m long passes a pole in 10 seconds. What is its speed in km/h?", options: ["45 km/h", "54 km/h", "60 km/h", "72 km/h"], answer: 1, explanation: "Speed = 150/10 = 15 m/s = 15 * 18/5 = 54 km/h." },
          { q: "If A completes a job in 12 days and B in 6 days, how many days together?", options: ["3 days", "4 days", "6 days", "9 days"], answer: 1, explanation: "1/12 + 1/6 = 3/12 = 1/4, so 4 days." },
          { q: "An item bought for Rs 400 is sold for Rs 460. What is the profit percentage?", options: ["12%", "15%", "20%", "60%"], answer: 1, explanation: "(60 / 400) * 100 = 15%." },
          { q: "In a class of 40, if 25 like Java and 20 like Python, and all like at least one, how many like both?", options: ["5", "10", "15", "20"], answer: 0, explanation: "25 + 20 - 40 = 5." },
          { q: "Two fair dice are rolled. Probability that the sum is 7?", options: ["1/6", "1/12", "1/36", "5/36"], answer: 0, explanation: "6 favorable pairs out of 36 = 6/36 = 1/6." }
        ]
      },
      {
        icon: "⚡",
        difficulty: "Intermediate",
        estimatedTime: "60-80 Hours",
        skillsGained: ["Arrays & Strings", "Two Pointers", "Trees & Graphs", "Dynamic Programming"],
        expectedOutcome: "Recognize high-frequency DSA patterns and write bug-free optimal solutions in coding interviews.",
        whatToLearn: [
          "Arrays, Hashing, Two Pointers, and Sliding Window",
          "Binary Search on arrays and answer space",
          "Linked Lists, Stacks, Queues, and Heaps",
          "Binary Trees, BSTs, BFS/DFS Graph traversals",
          "Essential Dynamic Programming (1D/2D DP, Knapsack, LCS)"
        ],
        learningOrder: [
          "1. Master Arrays, Hashing, and Two Pointers (20 problems).",
          "2. Practice Sliding Window and Binary Search (15 problems).",
          "3. Solve Tree & Graph BFS/DFS patterns (20 problems).",
          "4. Build intuition for memoization & tabulation in DP."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX Practice Problem Tracker", url: "#practice" },
          { type: "Notes", title: "DSA Arrays & Hashing Handwritten Notes", url: "#notes" }
        ],
        practiceSuggestions: [
          { type: "Coding", title: "Top 150 Placement Sheet", desc: "Solve and check off problems in the ASPIREX Practice Tracker." }
        ],
        miniProjects: [
          { title: "DSA Pattern Solution Repository", desc: "Document time/space complexity and approach for 50 solved problems.", deliverables: "Organized GitHub DSA repo" }
        ],
        assessment: [
          { q: "What is the optimal time complexity of Binary Search on a sorted array of size n?", options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"], answer: 1, explanation: "Each comparison halves the search space, yielding O(log n)." },
          { q: "Which data structure is used for Breadth-First Search (BFS) on a graph?", options: ["Stack", "Queue", "PriorityQueue only", "HashSet only"], answer: 1, explanation: "BFS explores level by level using a FIFO Queue." },
          { q: "Which technique solves 'Longest Substring Without Repeating Characters' in O(n)?", options: ["Nested 3 loops", "Sliding Window + HashSet/Map", "Bubble sort", "DFS"], answer: 1, explanation: "A variable-size sliding window tracks unique characters in O(n) time." },
          { q: "What are the two properties a problem needs for Dynamic Programming?", options: ["Sorted input and O(1) space", "Overlapping subproblems and optimal substructure", "Randomness and recursion", "Only graphs"], answer: 1, explanation: "DP caches solutions to overlapping subproblems." },
          { q: "Which traversal of a Binary Search Tree (BST) yields elements in sorted ascending order?", options: ["Preorder", "Inorder", "Postorder", "Level-order"], answer: 1, explanation: "Inorder (Left -> Root -> Right) visits BST nodes in ascending order." }
        ]
      },
      {
        icon: "💻",
        difficulty: "Intermediate",
        estimatedTime: "35-45 Hours",
        skillsGained: ["Operating Systems", "DBMS & SQL", "Computer Networks", "OOP"],
        expectedOutcome: "Answer core CS Fundamentals (OS, DBMS, CN) questions confidently in technical interviews and OAs.",
        whatToLearn: [
          "OS: Processes vs Threads, CPU scheduling, Deadlocks, Virtual Memory & Paging",
          "DBMS: Normalization (1NF-BCNF), ACID, Indexing, SQL Joins",
          "CN: OSI vs TCP/IP, TCP vs UDP, HTTP/HTTPS, DNS, TLS handshake"
        ],
        learningOrder: [
          "1. Revise OS scheduling, semaphores, and deadlock conditions.",
          "2. Revise DBMS normalization, keys, and SQL queries.",
          "3. Revise CN layers, TCP 3-way handshake, and HTTPS."
        ],
        resourceLinks: [
          { type: "Notes", title: "ASPIREX OS, DBMS & CN Handwritten Notes", url: "#notes" },
          { type: "Practice", title: "ASPIREX CS Fundamentals Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "MCQ", title: "OS + DBMS + CN Mock Tests", desc: "Score 80%+ on each CS subject mock test." }
        ],
        miniProjects: [
          { title: "CS Core Rapid-Revision Flashcards", desc: "Create 30 Q&A cards covering deadlocks, ACID, and TCP/UDP.", deliverables: "Revision deck" }
        ],
        assessment: [
          { q: "Which of the following is NOT one of Coffman's 4 necessary conditions for Deadlock?", options: ["Mutual Exclusion", "Hold and Wait", "Preemption", "Circular Wait"], answer: 2, explanation: "The 4th condition is NO Preemption (not Preemption)." },
          { q: "What is the key difference between a Process and a Thread?", options: ["Processes share heap memory by default", "Threads within the same process share heap/address space; processes have isolated memory", "Threads cannot run concurrently", "Processes are always faster to create"], answer: 1, explanation: "Threads share process memory while keeping separate stacks/registers." },
          { q: "Why is TCP called 'reliable' compared to UDP?", options: ["TCP has no headers", "TCP provides acknowledgments, retransmissions, and ordered delivery", "UDP uses encryption", "TCP is always faster"], answer: 1, explanation: "TCP guarantees ordered, reliable byte-stream delivery." },
          { q: "Which normal form eliminates transitive dependencies (non-key -> non-key)?", options: ["1NF", "2NF", "3NF", "0NF"], answer: 2, explanation: "Third Normal Form (3NF) removes transitive functional dependencies." },
          { q: "What does DNS do when you type a URL in your browser?", options: ["Compiles HTML", "Translates the domain name into an IP address", "Encrypts passwords", "Runs SQL"], answer: 1, explanation: "DNS resolves human-readable hostnames to IP addresses." }
        ]
      },
      {
        icon: "📄",
        difficulty: "Beginner",
        estimatedTime: "15-20 Hours",
        skillsGained: ["ATS Resume", "LinkedIn Branding", "STAR Behavioral Prep", "HR Rounds"],
        expectedOutcome: "Build a crisp 1-page ATS-friendly resume and deliver structured STAR behavioral answers.",
        whatToLearn: [
          "1-page ATS-friendly resume layout & action-verb + metric bullets",
          "Presenting 2-3 projects with architecture & measurable results",
          "STAR method (Situation, Task, Action, Result) for HR & managerial rounds",
          "Optimizing LinkedIn & GitHub profiles for recruiters"
        ],
        learningOrder: [
          "1. Format a clean 1-page ATS resume with quantified bullets.",
          "2. Write 5 STAR stories (leadership, conflict, failure, ownership, impact).",
          "3. Update LinkedIn headline, About, and pinned GitHub repos."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX Resume-Based AI Interview", url: "#mockinterview" },
          { type: "Course", title: "ASPIREX Placement Courses", url: "#courses" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Resume-Based AI Interview", desc: "Upload your resume in the AI Interview Hub and practice defending your projects." }
        ],
        miniProjects: [
          { title: "ATS-Ready 1-Page Resume v2", desc: "Quantified project bullets + clean single-column ATS layout.", deliverables: "Final PDF resume" }
        ],
        assessment: [
          { q: "What is the ideal resume length for most college students / freshers?", options: ["4 pages", "1 concise, high-impact page", "5 pages", "Half a paragraph"], answer: 1, explanation: "A focused 1-page resume maximizes recruiter readability." },
          { q: "What does STAR stand for in behavioral interviews?", options: ["Start, Test, Act, Repeat", "Situation, Task, Action, Result", "Skill, Team, Attitude, Role", "System, Time, API, Runtime"], answer: 1, explanation: "STAR structures behavioral answers around context, your actions, and outcomes." },
          { q: "Why avoid complex multi-column graphics/tables in an ATS resume?", options: ["ATS parsers can scramble text order and miss keywords", "PDFs forbid columns", "Recruiters dislike white space", "They increase font size"], answer: 0, explanation: "Simple single-column text parses reliably in Applicant Tracking Systems." },
          { q: "How should you answer 'Tell me about your biggest weakness'?", options: ["Say 'I have no weaknesses'", "Share a genuine non-fatal area you actively improved with concrete steps", "Say 'I am always late'", "Refuse to answer"], answer: 1, explanation: "Self-awareness plus concrete improvement shows maturity." },
          { q: "Which resume bullet is strongest?", options: ["Worked on a website", "Built React + Node e-commerce app with JWT auth, reducing checkout latency by 35%", "Knows HTML", "Team player"], answer: 1, explanation: "Specific tech stack + measurable outcome stands out." }
        ]
      },
      {
        icon: "🏆",
        difficulty: "Advanced",
        estimatedTime: "20-30 Hours",
        skillsGained: ["Company OAs", "Live Coding", "Technical & HR Interviews", "Offer Readiness"],
        expectedOutcome: "Simulate full company hiring loops and enter real placement drives with confidence.",
        whatToLearn: [
          "Full-length timed Online Assessments (Aptitude + Coding + CS)",
          "Live technical & resume deep-dive interviews",
          "Company-specific interview patterns (Product vs Service)",
          "Post-interview reflection & weak-area revision"
        ],
        learningOrder: [
          "1. Complete all ASPIREX Mock Tests.",
          "2. Complete at least 2 AI Mock Interviews (Technical + HR).",
          "3. Review AI rubric feedback and close remaining gaps."
        ],
        resourceLinks: [
          { type: "Practice", title: "ASPIREX AI Mock Interview Hub", url: "#mockinterview" },
          { type: "Practice", title: "ASPIREX Mock Tests", url: "#mocktests" }
        ],
        practiceSuggestions: [
          { type: "Challenge", title: "Company-Based AI Interview", desc: "Run a Company-Based Practice Interview in the AI Interview Hub." }
        ],
        miniProjects: [
          { title: "Placement Readiness Scorecard", desc: "Complete 3 Mock Tests + 2 AI Mock Interviews with 75%+ average.", deliverables: "Dashboard milestone" }
        ],
        assessment: [
          { q: "In a live coding interview, what should you do right after reading the problem?", options: ["Start typing silently immediately", "Restate the problem, ask clarifying questions, and discuss brute-force vs optimal", "Close the IDE", "Ask for the answer"], answer: 1, explanation: "Clarifying constraints and communicating your plan shows strong engineering habits." },
          { q: "If you get stuck during a technical interview, what is best?", options: ["Go completely silent for 5 minutes", "Think aloud, walk through a small example, and test edge cases", "Give up", "Change the topic"], answer: 1, explanation: "Thinking aloud lets the interviewer follow your reasoning and offer a helpful nudge." },
          { q: "Before submitting code in an Online Assessment, what should you test?", options: ["Only the happy path", "Edge cases: empty input, single element, duplicates, large constraints", "Nothing", "Font color"], answer: 1, explanation: "Hidden test cases frequently target boundary and edge conditions." },
          { q: "Why ask thoughtful questions at the end of an interview?", options: ["To waste time", "Shows genuine interest in the team's engineering culture and challenges", "It's mandatory by law", "To negotiate salary in round 1"], answer: 1, explanation: "Good questions demonstrate curiosity and engagement." },
          { q: "What is the best strategy after failing an interview round?", options: ["Quit applying", "Write down the questions you missed, revise those topics, and mock-practice again", "Blame the compiler", "Stop coding"], answer: 1, explanation: "Treating each interview as feedback accelerates your next pass." }
        ]
      }
    ]
  };
})();
