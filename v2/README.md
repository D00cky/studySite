# StudySite v2

Aplicação individual para estudar fundamentos de computação construindo uma CLI de tarefas em C. O mesmo problema vira um laboratório de testes, rede, interface web, PostgreSQL e Java. A aplicação de estudo roda no navegador. Os experimentos são feitos no seu próprio terminal e em uma base local de laboratório.

## Abrir

Da raiz do repositório:

```bash
python3 -m http.server 8087 --bind 127.0.0.1 --directory v2
```

Abra [localhost:8087](http://127.0.0.1:8087). O site funciona sem dependências instaladas pelo npm ou conta. Os registros e rascunhos ficam no navegador e na origem em que você abriu o site. O JSON baixado em **Registro** é uma cópia de consulta, sem função de restauração no aplicativo. O progresso da plataforma anterior continua no sistema em que foi registrado.

## Trilha de lançamento

| Módulo | Entrega do laboratório | Evidência de saída |
| --- | --- | --- |
| Terminal e execução | CLI em C | Diferencie compilação de execução, capture stdout e stderr e compare códigos de saída. |
| Dados e memória | Lista em memória e persistência em arquivo | Demonstre o limite da coleção e leia dados num novo processo. |
| Teste e mudança segura | Regressão automatizada e refatoração | Mostre o mesmo teste falhando e passando e explique o diff preparado no Git. |
| Da tela à requisição | Cliente web da lista de tarefas | Explique o contrato HTTP com uma resposta 200 e uma 404 no navegador. |
| Modelagem e PostgreSQL | Tabela de tarefas e histórico transacional | Mostre restrições rejeitando entradas e comprove o estado após rollback. |
| API Java e comportamento | Endpoint Spring Boot e consulta instrumentada | Verifique o contrato JSON e interprete planos de consulta obtidos no laboratório. |

Os módulos orientam a sequência. É possível abrir qualquer sessão para testar uma lacuna; **Hoje** retoma o rascunho mais recente. Os aprofundamentos registram dependências e propostas de prática. O acervo anterior fica em [`content/`](../content), com os tópicos que excedem o ciclo inicial, como arquitetura de computadores, algoritmos, concorrência, distribuídos, segurança defensiva, infraestrutura e projetos “construa o seu”.

## Curadoria e método

- Uma fonte principal por sessão, com seção e motivo da consulta. Use a fonte para destravar o exercício. Priorize documentação, capítulos públicos e exemplos que possam ser executados. Dê preferência a links para o ponto relevante. Confirme título e seção antes de acrescentar uma fonte.
- Previsão → prática com leitura focada e pistas graduais → evidência e explicação. Use exemplos curtos quando precisar estudar um padrão. Altere uma condição e compare a saída com sua previsão.
- O desempenho observado no laboratório é registrado pelo estudante. A quantidade de sessões com evidência indica atividade registrada. O checkpoint de cada módulo indica o que demonstrar. Revisões são autoavaliadas.
- Revisão no dia seguinte ao registro. Depois do primeiro acerto, nova tentativa após sete dias. Uma dificuldade reagenda para o dia seguinte. São intervalos simples do produto, apoiados no princípio de recuperação ativa e prática distribuída, sem pretensão de prescrever uma agenda ideal. [Dunlosky, *Strengthening the Student Toolbox*](https://www.aft.org/sites/default/files/media/2014/dunlosky.pdf#page=2)
- Mantenha duas sessões de 25 minutos em semanas corridas. A preparação de ferramentas pode ocupar um bloco à parte. Divida o laboratório quando precisar e use a nota de retomada para voltar.

## Código e verificação

- `curriculum.mjs` contém as sessões, fontes, critérios de saída e perguntas de revisão.
- `study.mjs` contém as regras de progresso, o formato dos registros e o agendamento.
- `app.mjs`, `index.html` e `style.css` implementam a interface estática.
- Rode `node --test v2/test/study.test.mjs` na raiz com Node 20 ou superior.
