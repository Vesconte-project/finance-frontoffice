Pedido ao agente do servidor: instalar o binding do research runtime `3ebbe42` (ENG-376)

Contexto. O binding do finance-infra fixa o research runtime no merge do orchestrator #63,
`3ebbe42005e882c862ebf9ec7dfb71ddee0066a6`. O lock fixa o ML Lab
`825ff0774909d8683325b97330e0ba3e97d19b58`: a auditoria lead-lag passa a correr no horizonte do
label (versão 2). A h=10 compara o lag 0 com os lags 10, 11 e 12. O runtime traz também a
exportação do modelo final (orchestrator #60 e #62), **desligada**: não se acrescenta
`PLATFORM_MODEL_EXPORT_ENABLED`. O backtest `3a8c189`, o strategy-lab `aebc199`, o Python 3.12.8,
o template `ba30912a`, o catálogo `703977ef`, o template de sinal `64acff5b` e o `gate.py` não
mudam. Não há migração SQL nem linha nova no `worker.env`. A referência é a secção «Binding do
lead-lag no horizonte do label (ENG-376) e da exportação do modelo, desligada (ENG-197)» de
`docs/ENG259_SHARDS_CUTOVER.md`, que remete para os passos 3 a 5 da secção do #274 e para «PATH do
worker e executáveis das etapas».

`$SHA` é um commit de `main` do finance-infra que já tem este binding. Nos comandos,
`D=/usr/local/libexec/finance-research-datasets`,
`ENV=/etc/finance/research-datasets/worker.env`,
`OLD=/srv/finance/releases/research-runtime/34b4cee6e8a7e3ce33399aff4018d876e714fd4d` e
`NEW=/srv/finance/releases/research-runtime/3ebbe42005e882c862ebf9ec7dfb71ddee0066a6`.

Pré-condições, só leitura. Parar se alguma falhar:

1. O binding instalado é o do #289 (orchestrator `34b4cee`): o `$D/reviewed-runtimes.json`
   instalado tem `orchestrator_merge_sha` `34b4cee…` e o `worker.env` aponta para `$OLD`. Se ainda
   estiver o #285 (`27f51f0`), este binding instala-se no lugar dele, mas segue então a secção do
   treino partilhado ligado, incluindo a ordem do `SHARED_TRAINING_PRICED`. Nesse caso, avisar o
   Francisco antes de continuar.
2. A release `$NEW` existe e está `verified`. O check
   `finance-prod/research-runtime/16a9e0d36a0ceb03/g99` do merge `3ebbe42` dá `R_VERIFIED`
   (06/12). Os launchers `ml-lab`, `finance-strategy-lab` e `finance-backtest` estão em `$NEW/bin`.
3. O plano do manifesto, como `user`, sem sudo (`docs/operations/FINANCE_OPERATIONS_MANIFEST.md`,
   `plan.py` do próprio `$SHA`, `--target $SHA`). O item `$D/reviewed-runtimes.json` aparece em
   `install`. Este binding não muda mais nenhum item de `$D`. Um item de `$D` que não dê `noop`
   já estava pendente antes (por exemplo, o template de sinal do #288, se ainda não estiver
   instalado): fica para o seu próprio bloco e não se instala neste. Um `refuse` ou `unknown`
   para o bloco.
4. A fila de research está vazia e não há job a correr. Com
   `pid=$(systemctl show -p MainPID --value finance-research-native-pull)`, se `pid` não for `0`,
   `ps -o pid=,etimes=,args= --ppid "$pid"` não pode mostrar um `platform_child`.
5. `ls -l $ENV` sem `+` (sem ACL). Anotar o dono, o grupo e o modo.

Bloco selado:

1. Guardar cópias dos bytes instalados de `$D/reviewed-runtimes.json` e de `$ENV`.
2. Extrair do `$SHA` com `git archive`, para uma pasta privada `$STAGE`,
   `deploy/research-datasets`. Confirmar que
   `$STAGE/deploy/research-datasets/reviewed-runtimes.json` tem `orchestrator_merge_sha` `3ebbe42…`,
   `runtime_lock_file_sha256`
   `b09f4946b339bb4109872fedb327b1f1cd4cccb633b6e9ac4d0e56e45e5b1f86`, `finance-ml-lab` `825ff07…`,
   `python` `3.12.8`, `market_template_sha256` `ba30912a…`, `model_settings_sha256` `703977ef…` e
   `signal_template_sha256` `64acff5b…`. Instalar:
   ```sh
   sudo install -o root -g root -m 0644 "$STAGE/deploy/research-datasets/reviewed-runtimes.json" "$D/reviewed-runtimes.json"
   ```
3. No `$ENV`, mudar só estas quatro linhas, preservando as outras, o dono, o grupo e o modo:
   - `FINANCE_RESEARCH_PYTHON`: o mesmo caminho de hoje, com `$OLD` trocado por `$NEW`;
   - `PYTHONPATH`: cada entrada que começa por `$OLD` passa a começar por `$NEW`;
   - `PATH`: tem de ficar
     `$NEW/bin:/srv/finance/releases/feature-store-worker/<SHA instalado hoje>/bin:/usr/local/bin:/usr/bin:/bin`,
     com os SHAs completos. A entrada do feature-store-worker fica a que lá está. Não usar
     `/srv/finance/current/...`;
   - `RESEARCH_RUNTIME_LOCK` (JSON componente → SHA completo): mudam só
     `"finance-ml-lab": "825ff0774909d8683325b97330e0ba3e97d19b58"` e
     `"finance-research-orchestrator": "3ebbe42005e882c862ebf9ec7dfb71ddee0066a6"`. As outras chaves
     ficam.

   Não acrescentar `PLATFORM_MODEL_EXPORT_ENABLED` nem outra chave. Depois, confirmar que nenhuma
   chave do `$ENV`, `PATH` incluída, nomeia `34b4cee`, e que o dono, o grupo e o modo ficaram iguais.
4. Como `finance-deploy` e com esse `PATH`, sem executar os CLIs, para `ml-lab`,
   `finance-strategy-lab`, `finance-backtest` e `finance-feature-store`: o `command -v <nome>` dá
   `$NEW/bin/<nome>` (os três primeiros) ou
   `/srv/finance/releases/feature-store-worker/<SHA>/bin/finance-feature-store`. O `realpath`
   desse caminho é igual ao próprio caminho, e o ficheiro é regular e executável. Se falhar,
   parar e repor o passo 3.
5. Correr
   `sudo python3 -I -B /usr/local/libexec/finance-research-datasets/configure_market_template.py plan`.
   Esperado: `unchanged`, com as duas chaves do template `current` e `ba30912a`. **Não correr
   `apply`.** Outro resultado para o bloco: repor o `$ENV` e o `reviewed-runtimes.json` guardados.
6. Confirmar outra vez que não há job a correr (pré-condição 4). Depois correr
   `sudo systemctl restart finance-research-native-pull`. A unit não mudou: não é preciso
   `daemon-reload`.

Verificação logo a seguir ao restart:

- `systemctl show finance-research-native-pull -p ActiveState -p Result -p NRestarts` dá `active`,
  `success` e `0`. Um guard bloqueado deixa a unit `inactive` com `Result=exec-condition`, e nada
  alerta. O código fica no journal da unit;
- no journal da unit (`journalctl -u finance-research-native-pull`), o guard (`gate.py worker`)
  aparece com `"status": "passed"`, `market_template_sha256` `ba30912a…` e `model_settings_sha256`
  `703977ef…` (e `signal_template_sha256` `64acff5b…`, se as linhas do template de sinal já
  estiverem no `worker.env`). Depois aparece `claim-next` com HTTP 200;
- o processo do worker corre com o Python de `$NEW`;
- o plano do manifesto dá `noop` no `$D/reviewed-runtimes.json`, e os outros itens de `$D`
  estão como antes do bloco.

Canário (o Francisco lança as runs na app; o agente confirma):

Nota: o `audit_version` (2) e os `comparison_lags` (`[10, 11, 12]`) do resumo lead-lag não chegam a
nenhuma superfície que se possa ler depois da run. Ficam em `ml_runs.research_diagnostics`, na
base da tentativa, e no diretório ML da tentativa, e os dois são apagados no fim. O resultado
enviado ao backend só leva o `audit_summary`: o estado, as contagens e os achados de cada
auditoria. Por isso o canário prova a versão 2 pelo que é visível:

1. Uma run Model Lab estrita (todas as runs de mercado são estritas no template `ba30912a`), de
   uma variante, com h=10 (os defaults), completa. No `audit_summary` da variante, o
   `lead_lag_audit` tem `status` `ok`, `fail_count` 0 e `unchecked_count` 0, e o resumo tem
   `validated: true`. O `runtime_lock` da linhagem privada da variante tem `finance-ml-lab`
   `825ff07…` e `finance-research-orchestrator` `3ebbe42…`.
   Nota: `validated: true` também exige que a `feature_causality_audit` esteja `ok`. Uma falha só
   nessa auditoria não é um problema do lead-lag; nesse caso, ler o `lead_lag_audit` à parte.
2. Uma run `thorough` de uma variante com h=10 (a suite de placebo, backend #191) completa. No
   `leakage_audit` da variante, a linha `planted_future_input` tem `shift_days` = 10, `status`
   `ok` e `caught: true`. Esta linha prova que a auditoria corre na versão 2, contra os lags 10 a
   12: com a versão 1 não tinha `shift_days` e, a h=10, dava `caught: false`.
3. Se a etapa ML falhar por diagnóstico estrito, o canário não passou:
   - com achados no `lead_lag_audit` (`fail_count` > 0 ou um `feature` nos `findings`), é um
     `warning` real: o guard viu um input suspeito. Registar o input e falar com o Francisco antes
     de reverter;
   - sem achados (`not_available`), a auditoria não comparou nada. É razão para reverter.

   Se a linha do placebo vier `caught: false` com `status` `ok`, ou sem `shift_days`, parar e
   reportar.
4. Registar os SHAs, o estado da unit e o resultado do canário na ENG-376 e na ENG-338.

Reversão:

1. Esvaziar a fila e confirmar que não há job a correr (pré-condição 4).
2. Repor juntos os bytes guardados do `$ENV` (o do #289, a apontar para `$OLD`, com o dono, o
   grupo e o modo de antes) e do `$D/reviewed-runtimes.json` (`root:root 0644`, com
   `orchestrator_merge_sha` `34b4cee…`).
3. Correr `configure_market_template.py plan`, que deve dar `unchanged`. Depois correr
   `sudo systemctl restart finance-research-native-pull` e repetir as verificações da unit:
   `active`, `success`, `0`, guard `passed` com `ba30912a…` e `703977ef…`, e `claim-next` com 200.
4. O backend fica como está. Os resultados já publicados continuam válidos, e as linhas de placebo
   da versão 2 são lidas como as da versão 1. A release `$NEW` pode ficar, e a retenção decide
   sobre ela. Não apagar diretórios de release à mão.
