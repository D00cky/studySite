// Gerado por scripts/update-roadmap.py a partir de content/.
export const platform = "https://studysite.187-127-4-191.sslip.io";
export const roadmap = [
  {
    "id": "programacao",
    "title": "Terminal, máquina e C",
    "summary": "Linux, Git, representação de dados e compilação.",
    "entry": "terminal-shell",
    "reading": "akita-hello-world",
    "readingLabel": "Akita #93 · Entendendo C",
    "project": "c-task-cli",
    "topics": [
      "terminal-shell",
      "filesystem-permissions",
      "processes-streams-exit-codes",
      "git-fundamentals",
      "binary-hexadecimal",
      "integer-representation-overflow",
      "text-encoding",
      "floating-point",
      "cpu-memory-caches",
      "c-types-functions",
      "c-arrays-structs",
      "c-preprocessor",
      "compilation-pipeline",
      "linking-object-files"
    ],
    "sequence": [
      "terminal-shell",
      "git-fundamentals",
      "binary-hexadecimal",
      "integer-representation-overflow",
      "processes-streams-exit-codes",
      "c-types-functions",
      "c-preprocessor",
      "compilation-pipeline",
      "c-arrays-structs",
      "cpu-memory-caches",
      "text-encoding",
      "linking-object-files",
      "filesystem-permissions"
    ]
  },
  {
    "id": "memoria",
    "title": "Memória e sistemas operacionais",
    "summary": "Ponteiros, stack e heap, processos e arquivos.",
    "entry": "pointers",
    "reading": "ostep-processes",
    "readingLabel": "OSTEP · Processes",
    "project": "mini-shell",
    "topics": [
      "pointers",
      "stack-heap-lifetime",
      "dynamic-allocation-ownership",
      "c-strings",
      "memory-debugging",
      "processes-syscalls",
      "file-descriptors",
      "signals",
      "filesystems",
      "virtual-memory"
    ],
    "sequence": [
      "pointers",
      "stack-heap-lifetime",
      "dynamic-allocation-ownership",
      "processes-syscalls",
      "virtual-memory",
      "file-descriptors",
      "filesystems"
    ]
  },
  {
    "id": "algoritmos",
    "title": "Matemática e algoritmos",
    "summary": "Matemática discreta, complexidade, estruturas de dados e grafos.",
    "entry": "complexity-analysis",
    "reading": "mit-6042j-spring-2015",
    "readingLabel": "MIT · Mathematics for Computer Science",
    "readingNote": "Estude lógica, provas e contagem em paralelo; use as seções de grafos e probabilidade conforme os exercícios pedirem.",
    "project": "dynamic-array-hash-table",
    "topics": [
      "complexity-analysis",
      "searching-sorting",
      "dynamic-arrays",
      "linked-lists",
      "stacks-queues",
      "binary-search-trees",
      "hash-tables",
      "heaps-priority-queues",
      "graphs-traversal",
      "dependency-graphs"
    ],
    "sequence": [
      "complexity-analysis",
      "searching-sorting",
      "dynamic-arrays",
      "linked-lists",
      "hash-tables",
      "binary-search-trees",
      "stacks-queues",
      "graphs-traversal"
    ]
  },
  {
    "id": "redes",
    "title": "Concorrência e redes",
    "summary": "Threads, sincronização, DNS, TCP e HTTP.",
    "entry": "threads-basics",
    "reading": "kurose-ross-cap2-camada-aplicacao",
    "readingLabel": "Kurose & Ross · Camada de aplicação",
    "project": "tcp-http-lab",
    "topics": [
      "threads-basics",
      "race-conditions-synchronization",
      "deadlocks",
      "bounded-queues",
      "dns-ip",
      "error-detection",
      "tcp-udp-sockets",
      "http-protocol",
      "tls-concepts",
      "timeouts-caching"
    ],
    "sequence": [
      "threads-basics",
      "race-conditions-synchronization",
      "deadlocks",
      "dns-ip",
      "tcp-udp-sockets",
      "http-protocol",
      "timeouts-caching",
      "bounded-queues"
    ]
  },
  {
    "id": "bancos",
    "title": "Bancos de dados",
    "summary": "Modele os dados e investigue como o banco executa consultas e mantém consistência com transações, índices e locks.",
    "entry": "relational-modeling-constraints",
    "reading": "postgres-tutorial-sql-language",
    "readingLabel": "PostgreSQL · Tutorial SQL",
    "project": "postgres-performance-lab",
    "topics": [
      "relational-modeling-constraints",
      "joins-aggregation",
      "transactions-basics",
      "indexes",
      "query-plans",
      "isolation-locks",
      "pagination"
    ],
    "sequence": [
      "relational-modeling-constraints",
      "joins-aggregation",
      "transactions-basics",
      "indexes",
      "query-plans",
      "isolation-locks"
    ]
  },
  {
    "id": "engenharia",
    "title": "Engenharia de software e segurança",
    "summary": "Transforme uma necessidade em requisito verificável. Projete, teste e evolua software com refatoração, CI e segurança defensiva.",
    "entry": "requirements-modularity",
    "reading": "engsoftmoderna-cap8-testes",
    "readingLabel": "Engenharia de Software Moderna · Testes",
    "project": "task-platform",
    "topics": [
      "requirements-modularity",
      "interfaces-testing",
      "refactoring",
      "architecture-ci",
      "authentication-sessions",
      "authorization",
      "input-validation",
      "secrets-threat-modeling"
    ],
    "sequence": [
      "requirements-modularity",
      "interfaces-testing",
      "refactoring",
      "architecture-ci",
      "authentication-sessions",
      "authorization",
      "secrets-threat-modeling"
    ]
  },
  {
    "id": "distribuidos",
    "title": "Sistemas distribuídos e operação",
    "summary": "Entenda falhas parciais e consistência. Aplique esse conhecimento para observar, publicar e recuperar um sistema em operação.",
    "entry": "partial-failure-retries",
    "reading": "ddia-2e",
    "readingLabel": "Designing Data-Intensive Applications",
    "readingNote": "Para começar, procure a parte sobre falhas em sistemas distribuídos e compare com a lição sobre retries.",
    "project": "task-platform",
    "topics": [
      "partial-failure-retries",
      "idempotency",
      "queues-delivery-semantics",
      "consistency-models",
      "logs-metrics-traces",
      "profiling-benchmarks",
      "latency-percentiles-diagnosis",
      "containers-deployment",
      "health-checks-rollback",
      "ai-evaluation-structured-outputs"
    ],
    "sequence": [
      "partial-failure-retries",
      "idempotency",
      "queues-delivery-semantics",
      "consistency-models",
      "logs-metrics-traces",
      "containers-deployment",
      "health-checks-rollback"
    ]
  }
];
export const electives = [
  {
    "id": "backend-java",
    "entry": "java-fundamentals",
    "title": "Backend com Java e PostgreSQL",
    "topics": [
      "java-fundamentals",
      "spring-web-backend",
      "jdbc-postgresql",
      "backend-testing-java"
    ]
  },
  {
    "id": "frontend",
    "entry": "semantic-html-accessibility",
    "title": "Frontend",
    "topics": [
      "semantic-html-accessibility",
      "css-layout",
      "javascript-browser",
      "rendering-performance",
      "frontend-testing"
    ]
  },
  {
    "id": "linguagens",
    "entry": "tokenizing-parsing",
    "title": "Linguagens e interpretadores",
    "topics": [
      "tokenizing-parsing",
      "tree-walk-evaluation",
      "scope-environments"
    ]
  },
  {
    "id": "sistemas",
    "entry": "memory-allocators",
    "title": "Programação de sistemas",
    "topics": [
      "systems-io-performance",
      "memory-allocators",
      "low-level-concurrency"
    ]
  }
];
export const supplements = [
  {
    "title": "Matemática de base e cálculo",
    "summary": "Pré-cálculo e a sequência de cálculo do currículo da OSSU.",
    "url": "https://cs.ossu.dev/#core-math"
  },
  {
    "title": "Ética, privacidade e propriedade intelectual",
    "summary": "Disciplinas de ética profissional e privacidade para estudar em paralelo.",
    "url": "https://cs.ossu.dev/#core-ethics"
  },
  {
    "title": "Paradigmas de programação",
    "summary": "Programação funcional e design orientado a objetos.",
    "url": "https://cs.ossu.dev/#core-programming"
  },
  {
    "title": "Aplicações e eletivas",
    "summary": "Computação gráfica, machine learning e outros percursos de especialização.",
    "url": "https://cs.ossu.dev/#core-applications"
  }
];
export const catalog = {
  "topics": {
    "terminal-shell": "Terminal e shell",
    "filesystem-permissions": "Sistema de arquivos e permissões",
    "processes-streams-exit-codes": "Processos, stdin/stdout/stderr e exit codes",
    "git-fundamentals": "Fundamentos de Git",
    "binary-hexadecimal": "Binário e hexadecimal",
    "integer-representation-overflow": "Inteiros, complemento de dois e overflow",
    "text-encoding": "Encoding de texto (ASCII, Unicode, UTF-8)",
    "floating-point": "Ponto flutuante",
    "cpu-memory-caches": "CPU, RAM e caches",
    "c-types-functions": "Tipos, variáveis e funções em C",
    "c-arrays-structs": "Arrays e structs",
    "c-preprocessor": "Pré-processador e headers",
    "compilation-pipeline": "O pipeline de compilação",
    "linking-object-files": "Object files, símbolos e linking",
    "pointers": "Ponteiros",
    "stack-heap-lifetime": "Stack, heap e lifetime",
    "dynamic-allocation-ownership": "Alocação dinâmica e ownership",
    "c-strings": "Strings em C",
    "memory-debugging": "Depuração de memória e de programas",
    "complexity-analysis": "Análise de complexidade",
    "searching-sorting": "Busca e ordenação",
    "dynamic-arrays": "Arrays dinâmicos",
    "linked-lists": "Listas ligadas",
    "stacks-queues": "Pilhas e filas",
    "binary-search-trees": "Árvores de busca",
    "hash-tables": "Tabelas hash",
    "heaps-priority-queues": "Heaps e filas de prioridade",
    "graphs-traversal": "Grafos e travessias",
    "dependency-graphs": "Grafos de dependência e ordenação topológica",
    "processes-syscalls": "Processos e syscalls",
    "file-descriptors": "Descritores de arquivo, redirecionamento e pipes",
    "signals": "Sinais",
    "filesystems": "Sistemas de arquivos",
    "virtual-memory": "Memória virtual",
    "threads-basics": "Threads",
    "race-conditions-synchronization": "Condições de corrida e sincronização",
    "deadlocks": "Deadlocks",
    "bounded-queues": "Filas limitadas e produtor-consumidor",
    "dns-ip": "DNS e IP",
    "error-detection": "Detecção e correção de erros (paridade, checksum, CRC)",
    "tcp-udp-sockets": "TCP, UDP e sockets",
    "http-protocol": "HTTP",
    "tls-concepts": "Conceitos de TLS",
    "timeouts-caching": "Timeouts e caching",
    "relational-modeling-constraints": "Modelagem relacional e constraints",
    "joins-aggregation": "Joins e agregação",
    "transactions-basics": "Transações",
    "indexes": "Índices",
    "query-plans": "Query plans",
    "isolation-locks": "Isolamento e locks",
    "pagination": "Paginação",
    "requirements-modularity": "Requisitos e modularidade",
    "interfaces-testing": "Interfaces e testes",
    "refactoring": "Refatoração",
    "architecture-ci": "Arquitetura e integração contínua",
    "partial-failure-retries": "Falha parcial e retries",
    "idempotency": "Idempotência",
    "queues-delivery-semantics": "Filas e semântica de entrega",
    "consistency-models": "Modelos de consistência",
    "authentication-sessions": "Autenticação e sessões",
    "authorization": "Autorização",
    "input-validation": "Validação de entrada e injeção",
    "secrets-threat-modeling": "Segredos e threat modeling",
    "logs-metrics-traces": "Logs, métricas e traces",
    "profiling-benchmarks": "Profiling e benchmarks",
    "latency-percentiles-diagnosis": "Latência, p95/p99 e diagnóstico",
    "containers-deployment": "Containers e deploy",
    "health-checks-rollback": "Health checks e rollback",
    "ai-evaluation-structured-outputs": "Avaliação, structured outputs e fallbacks em IA aplicada",
    "semantic-html-accessibility": "HTML semântico e acessibilidade",
    "css-layout": "CSS e layout",
    "javascript-browser": "JavaScript e o navegador",
    "rendering-performance": "Renderização e desempenho no navegador",
    "frontend-testing": "Testes de frontend",
    "java-fundamentals": "Fundamentos de Java moderno",
    "spring-web-backend": "APIs HTTP com Spring Boot",
    "jdbc-postgresql": "Acesso a dados com JDBC e PostgreSQL",
    "backend-testing-java": "Testes de backend em Java",
    "tokenizing-parsing": "Tokenização e parsing",
    "tree-walk-evaluation": "Avaliação de expressões",
    "scope-environments": "Escopo e ambientes",
    "systems-io-performance": "I/O de baixo nível e desempenho",
    "memory-allocators": "Alocadores de memória",
    "low-level-concurrency": "Concorrência de baixo nível"
  },
  "prerequisites": {
    "terminal-shell": [],
    "filesystem-permissions": [
      "terminal-shell"
    ],
    "processes-streams-exit-codes": [
      "terminal-shell"
    ],
    "git-fundamentals": [
      "terminal-shell"
    ],
    "binary-hexadecimal": [
      "terminal-shell"
    ],
    "integer-representation-overflow": [
      "binary-hexadecimal"
    ],
    "text-encoding": [
      "binary-hexadecimal"
    ],
    "floating-point": [
      "binary-hexadecimal",
      "integer-representation-overflow"
    ],
    "cpu-memory-caches": [
      "binary-hexadecimal"
    ],
    "c-types-functions": [
      "processes-streams-exit-codes",
      "integer-representation-overflow"
    ],
    "c-arrays-structs": [
      "c-types-functions"
    ],
    "c-preprocessor": [
      "c-types-functions"
    ],
    "compilation-pipeline": [
      "c-preprocessor"
    ],
    "linking-object-files": [
      "compilation-pipeline"
    ],
    "pointers": [
      "c-arrays-structs"
    ],
    "stack-heap-lifetime": [
      "pointers"
    ],
    "dynamic-allocation-ownership": [
      "stack-heap-lifetime"
    ],
    "c-strings": [
      "pointers",
      "text-encoding"
    ],
    "memory-debugging": [
      "dynamic-allocation-ownership"
    ],
    "complexity-analysis": [
      "dynamic-allocation-ownership",
      "cpu-memory-caches"
    ],
    "searching-sorting": [
      "complexity-analysis"
    ],
    "dynamic-arrays": [
      "complexity-analysis",
      "dynamic-allocation-ownership"
    ],
    "linked-lists": [
      "pointers",
      "complexity-analysis"
    ],
    "stacks-queues": [
      "dynamic-arrays",
      "linked-lists"
    ],
    "binary-search-trees": [
      "searching-sorting",
      "linked-lists"
    ],
    "hash-tables": [
      "dynamic-arrays",
      "linked-lists"
    ],
    "heaps-priority-queues": [
      "binary-search-trees",
      "dynamic-arrays"
    ],
    "graphs-traversal": [
      "stacks-queues",
      "hash-tables"
    ],
    "dependency-graphs": [
      "graphs-traversal"
    ],
    "processes-syscalls": [
      "processes-streams-exit-codes",
      "stack-heap-lifetime"
    ],
    "file-descriptors": [
      "processes-syscalls"
    ],
    "signals": [
      "processes-syscalls"
    ],
    "filesystems": [
      "file-descriptors",
      "filesystem-permissions"
    ],
    "virtual-memory": [
      "stack-heap-lifetime",
      "cpu-memory-caches"
    ],
    "threads-basics": [
      "processes-syscalls",
      "virtual-memory"
    ],
    "race-conditions-synchronization": [
      "threads-basics"
    ],
    "deadlocks": [
      "race-conditions-synchronization"
    ],
    "bounded-queues": [
      "race-conditions-synchronization",
      "stacks-queues"
    ],
    "dns-ip": [
      "processes-streams-exit-codes",
      "binary-hexadecimal"
    ],
    "error-detection": [
      "binary-hexadecimal",
      "integer-representation-overflow"
    ],
    "tcp-udp-sockets": [
      "dns-ip",
      "file-descriptors"
    ],
    "http-protocol": [
      "tcp-udp-sockets",
      "text-encoding"
    ],
    "tls-concepts": [
      "http-protocol"
    ],
    "timeouts-caching": [
      "http-protocol"
    ],
    "relational-modeling-constraints": [
      "terminal-shell",
      "complexity-analysis"
    ],
    "joins-aggregation": [
      "relational-modeling-constraints"
    ],
    "transactions-basics": [
      "joins-aggregation"
    ],
    "indexes": [
      "joins-aggregation",
      "binary-search-trees"
    ],
    "query-plans": [
      "indexes"
    ],
    "isolation-locks": [
      "transactions-basics",
      "deadlocks"
    ],
    "pagination": [
      "indexes",
      "query-plans"
    ],
    "requirements-modularity": [
      "linking-object-files",
      "complexity-analysis"
    ],
    "interfaces-testing": [
      "requirements-modularity"
    ],
    "refactoring": [
      "interfaces-testing",
      "git-fundamentals"
    ],
    "architecture-ci": [
      "interfaces-testing",
      "processes-streams-exit-codes"
    ],
    "partial-failure-retries": [
      "timeouts-caching",
      "bounded-queues"
    ],
    "idempotency": [
      "partial-failure-retries",
      "transactions-basics"
    ],
    "queues-delivery-semantics": [
      "idempotency",
      "bounded-queues"
    ],
    "consistency-models": [
      "queues-delivery-semantics",
      "isolation-locks"
    ],
    "authentication-sessions": [
      "http-protocol",
      "relational-modeling-constraints"
    ],
    "authorization": [
      "authentication-sessions"
    ],
    "input-validation": [
      "authentication-sessions",
      "c-strings"
    ],
    "secrets-threat-modeling": [
      "authorization",
      "filesystem-permissions"
    ],
    "logs-metrics-traces": [
      "http-protocol",
      "processes-streams-exit-codes"
    ],
    "profiling-benchmarks": [
      "cpu-memory-caches",
      "complexity-analysis"
    ],
    "latency-percentiles-diagnosis": [
      "logs-metrics-traces",
      "profiling-benchmarks",
      "query-plans"
    ],
    "containers-deployment": [
      "processes-syscalls",
      "filesystems",
      "architecture-ci"
    ],
    "health-checks-rollback": [
      "containers-deployment",
      "logs-metrics-traces"
    ],
    "ai-evaluation-structured-outputs": [
      "interfaces-testing",
      "partial-failure-retries"
    ],
    "semantic-html-accessibility": [
      "terminal-shell"
    ],
    "css-layout": [
      "semantic-html-accessibility"
    ],
    "javascript-browser": [
      "semantic-html-accessibility",
      "http-protocol"
    ],
    "rendering-performance": [
      "javascript-browser",
      "css-layout"
    ],
    "frontend-testing": [
      "javascript-browser",
      "interfaces-testing"
    ],
    "java-fundamentals": [
      "dynamic-allocation-ownership",
      "complexity-analysis"
    ],
    "spring-web-backend": [
      "java-fundamentals",
      "http-protocol"
    ],
    "jdbc-postgresql": [
      "spring-web-backend",
      "transactions-basics"
    ],
    "backend-testing-java": [
      "jdbc-postgresql",
      "interfaces-testing"
    ],
    "tokenizing-parsing": [
      "binary-search-trees",
      "c-strings"
    ],
    "tree-walk-evaluation": [
      "tokenizing-parsing"
    ],
    "scope-environments": [
      "tree-walk-evaluation",
      "stack-heap-lifetime"
    ],
    "systems-io-performance": [
      "file-descriptors",
      "profiling-benchmarks"
    ],
    "memory-allocators": [
      "dynamic-allocation-ownership",
      "virtual-memory"
    ],
    "low-level-concurrency": [
      "race-conditions-synchronization",
      "cpu-memory-caches"
    ]
  },
  "projects": {
    "c-task-cli": "CLI de tarefas em C",
    "dynamic-array-hash-table": "Vetor dinâmico e tabela hash",
    "mini-shell": "Mini shell",
    "postgres-performance-lab": "Laboratório de desempenho no PostgreSQL",
    "task-platform": "Projeto cumulativo: plataforma de processamento de tarefas",
    "tcp-http-lab": "Laboratório TCP/HTTP"
  },
  "resources": {
    "akita-hello-world": {
      "title": "[Akitando] #93 - Hello World Como Você Nunca Viu! | Entendendo C",
      "url": "https://akitaonrails.com/2021/03/06/akitando-93-hello-world-como-voce-nunca-viu-entendendo-c/"
    },
    "ddia-2e": {
      "title": "Designing Data-Intensive Applications (2ª edição)",
      "url": "https://martin.kleppmann.com/2026/03/24/designing-data-intensive-applications-2e.html"
    },
    "engsoftmoderna-cap8-testes": {
      "title": "Engenharia de Software Moderna — Cap. 8: Testes",
      "url": "https://engsoftmoderna.info/cap8.html"
    },
    "kurose-ross-cap2-camada-aplicacao": {
      "title": "Kurose & Ross — Capítulo 2: Application Layer (videoaulas e slides do capítulo)",
      "url": "https://gaia.cs.umass.edu/kurose_ross/videos/2/"
    },
    "mit-6042j-spring-2015": {
      "title": "MIT 6.042J Mathematics for Computer Science (Spring 2015)",
      "url": "https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-spring-2015/"
    },
    "ostep-processes": {
      "title": "OSTEP — Processes",
      "url": "https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-intro.pdf"
    },
    "postgres-tutorial-sql-language": {
      "title": "PostgreSQL — Chapter 2. The SQL Language",
      "url": "https://www.postgresql.org/docs/current/tutorial-sql.html"
    }
  }
};
