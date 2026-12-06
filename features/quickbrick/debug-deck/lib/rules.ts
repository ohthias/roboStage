/**
 * Assistente de investigação: regras simples que reconhecem mensagens
 * comuns do FTC SDK, do Android e do REV Control System. Cada regra só
 * sugere: "possível causa" e "verificação recomendada", nunca diagnóstico.
 * A mensagem original (em inglês) é sempre preservada pela interface.
 */

export type RuleCategory =
  | "hub"
  | "timeout"
  | "usb"
  | "hardware-init"
  | "exception"
  | "opmode-end"
  | "power"
  | "sensor"
  | "loop";

export interface Reference {
  label: string;
  url: string;
}

export interface InvestigationRule {
  id: string;
  category: RuleCategory;
  title: string;
  patterns: RegExp[];
  explanation: string;
  causes: string[];
  checks: string[];
  reference?: Reference;
}

export const CATEGORY_LABEL: Record<RuleCategory, string> = {
  hub: "Comunicação com hubs",
  timeout: "Timeouts",
  usb: "Dispositivos USB",
  "hardware-init": "Inicialização de hardware",
  exception: "Exceptions",
  "opmode-end": "Encerramento de OpMode",
  power: "Energia e tensão",
  sensor: "Sensores",
  loop: "Desempenho do loop",
};

const REF = {
  logs: { label: "FTC Docs — Using Log Files", url: "https://ftc-docs.firstinspires.org/en/latest/control_system_troubleshooting/using_log_files/using-log-files.html" },
  common: { label: "FTC Docs — Troubleshooting Common Issues", url: "https://ftc-docs.firstinspires.org/en/latest/control_system_troubleshooting/troubleshooting_common_issues/troubleshooting-common-issues.html" },
  guide: { label: "FTC Docs — Control System Troubleshooting", url: "https://ftc-docs.firstinspires.org/en/latest/control_system_troubleshooting/index.html" },
  esd: { label: "FTC Docs — Managing ESD Effects", url: "https://ftc-docs.firstinspires.org/en/latest/hardware_and_software_configuration/configuring/managing_esd/managing-esd.html" },
  rev: { label: "REV — Log Viewer (REV Hardware Client)", url: "https://docs.revrobotics.com/rev-hardware-client/control-hub/using-the-log-viewer" },
} satisfies Record<string, Reference>;

export const RULES: InvestigationRule[] = [
  {
    id: "hub-not-responding",
    category: "hub",
    title: "Hub sem resposta",
    patterns: [
      /(module|hub|lynx\w*).{0,40}(not responding|is not responding|failed to respond|unresponsive)/i,
      /problem communicating with/i,
      /lynx.{0,30}(nack|timeout|timed out)/i,
      /LynxNackException/i,
      /unable to (open|communicate with).{0,30}(lynx|hub)/i,
    ],
    explanation: "O Robot Controller registrou falha de comunicação com um REV Hub (Control Hub ou Expansion Hub).",
    causes: [
      "Cabo RS-485 ou USB solto, danificado ou mal crimpado entre os hubs.",
      "Queda momentânea de alimentação no hub (bateria fraca, conector XT30 frouxo).",
      "Descarga eletrostática (ESD) no chassi ou nos cabos.",
      "Endereço de hub duplicado ou configuração do robô diferente do hardware conectado.",
    ],
    checks: [
      "Verificar os cabos RS-485/USB e conectores de energia de cada hub.",
      "Conferir se o LED do hub pisca em azul (normal) ou indica falha.",
      "Comparar a configuração ativa com os hubs conectados no REV Hardware Client.",
      "Repetir o teste com a bateria carregada e observar se a mensagem volta.",
    ],
    reference: REF.common,
  },
  {
    id: "hub-firmware",
    category: "hub",
    title: "Firmware ou versão do hub",
    patterns: [/firmware.{0,40}(out of date|outdated|needs? (an )?update|update (required|recommended|available)|mismatch|incompatible)/i],
    explanation: "Há menção à versão de firmware de um hub ou dispositivo.",
    causes: ["Firmware do hub desatualizado em relação ao Robot Controller.", "Hub substituído sem atualização."],
    checks: ["Atualizar o firmware pelo REV Hardware Client.", "Conferir a versão do Robot Controller e do Driver Station."],
    reference: REF.rev,
  },
  {
    id: "timeout-generic",
    category: "timeout",
    title: "Tempo esgotado (timeout)",
    patterns: [/\btimed?\s?-?out\b/i, /\btimeout(exception)?\b/i, /took too long/i, /deadline exceeded/i],
    explanation: "Uma operação demorou mais do que o tempo permitido e foi interrompida.",
    causes: [
      "Comunicação lenta ou interrompida com um dispositivo (hub, sensor, câmera).",
      "Código bloqueante (sleep, laços longos) atrasando o restante do OpMode.",
    ],
    checks: [
      "Observar quais registros aparecem imediatamente antes do timeout.",
      "Procurar chamadas bloqueantes no trecho do código executado nesse momento.",
    ],
    reference: REF.logs,
  },
  {
    id: "ds-connection",
    category: "timeout",
    title: "Conexão com o Driver Station",
    patterns: [/(lost|lose|losing|dropped).{0,30}(connection|contact).{0,30}(driver station|robot controller|peer)/i, /heartbeat.{0,30}(timeout|lost|missed)/i, /(driver station|peer).{0,20}disconnected/i, /wifi.{0,20}(disconnect|lost)/i],
    explanation: "O registro indica perda de contato entre o Robot Controller e o Driver Station.",
    causes: ["Interferência ou congestionamento Wi-Fi no canal usado.", "Robot Controller reiniciando (queda de energia).", "Distância ou obstrução entre os dispositivos."],
    checks: [
      "Verificar se há reinício do app logo depois (busque START - OPMODE ou mensagens de inicialização).",
      "Trocar o canal Wi-Fi do Control Hub e repetir o teste.",
      "Conferir a alimentação do Control Hub durante a perda de conexão.",
    ],
    reference: REF.common,
  },
  {
    id: "usb-detached",
    category: "usb",
    title: "Dispositivo USB desconectado",
    patterns: [/usb.{0,40}(detach|detached|disconnect|removed|lost)/i, /(detach|detached).{0,30}usb/i, /ft_?device.{0,40}(close|lost|error)/i, /unable to open.{0,30}usb/i, /usb device .{0,60}not found/i],
    explanation: "Um dispositivo USB (hub, câmera ou adaptador) deixou de ser visto pelo Robot Controller.",
    causes: ["Cabo USB com mau contato ou forçado na porta.", "Câmera ou hub puxando mais corrente do que a porta fornece.", "Descarga eletrostática."],
    checks: ["Prender os cabos USB com alívio de tensão.", "Testar outro cabo/porta.", "Verificar se a mensagem coincide com impactos ou movimentos bruscos do robô."],
    reference: REF.esd,
  },
  {
    id: "usb-attached",
    category: "usb",
    title: "Dispositivo USB conectado",
    patterns: [/usb.{0,40}(attached|connected)\b/i],
    explanation: "Um dispositivo USB foi (re)conectado. Junto de uma desconexão, sugere mau contato.",
    causes: ["Reconexão automática após uma queda de contato."],
    checks: ["Comparar com registros de desconexão próximos para medir quanto tempo o dispositivo ficou fora."],
  },
  {
    id: "hw-not-found",
    category: "hardware-init",
    title: "Dispositivo não encontrado no hardwareMap",
    patterns: [/unable to find a hardware device with (the )?name/i, /no (such )?hardware device/i, /hardwareMap\.get.{0,40}(failed|exception)/i, /no active configuration/i, /configuration.{0,30}(not found|missing|invalid)/i],
    explanation: "O código pediu ao hardwareMap um nome que não existe na configuração ativa do robô.",
    causes: [
      "Nome no código diferente do nome na configuração (maiúsculas, espaços, digitação).",
      "Configuração errada selecionada no Driver Station.",
      "Dispositivo não cadastrado na porta usada.",
    ],
    checks: ["Comparar o nome no código com a configuração ativa, letra por letra.", "Confirmar qual configuração está ativa no Driver Station.", "Reabrir a configuração e salvar novamente."],
    reference: REF.common,
  },
  {
    id: "hw-init-failed",
    category: "hardware-init",
    title: "Falha ao inicializar hardware",
    patterns: [/(failed|unable|error).{0,30}(initializ|init\b)/i, /initialization.{0,20}(failed|error)/i, /could not (initialize|arm|start).{0,40}(device|module|hub|sensor|camera)/i],
    explanation: "Um dispositivo não completou a inicialização.",
    causes: ["Dispositivo sem energia ou mal conectado.", "Tipo de dispositivo configurado diferente do conectado.", "Inicialização disparada antes do hardware ficar pronto."],
    checks: ["Conferir o tipo de dispositivo na configuração.", "Verificar cabos e LEDs do dispositivo.", "Observar a ordem dos registros de inicialização."],
    reference: REF.guide,
  },
  {
    id: "exception-npe",
    category: "exception",
    title: "NullPointerException",
    patterns: [/NullPointerException/],
    explanation: "O código usou uma variável que ainda era null (por exemplo, um motor que não foi obtido do hardwareMap).",
    causes: ["Objeto usado antes de hardwareMap.get(...).", "Variável redeclarada dentro de um método, escondendo o campo da classe."],
    checks: ["Ler a primeira linha 'at ...' do seu pacote no stack trace para achar o arquivo e a linha.", "Conferir se todos os dispositivos são obtidos no init."],
    reference: REF.logs,
  },
  {
    id: "exception-uncaught",
    category: "exception",
    title: "Exception não tratada",
    patterns: [/uncaught exception/i, /FATAL EXCEPTION/, /user code threw/i, /\b\w+(Exception|Error):\s/, /^Caused by:/m],
    explanation: "Uma exception interrompeu o código. O stack trace indica onde ela começou.",
    causes: ["Erro de programação (índice inválido, conversão, divisão por zero).", "Estado inesperado de hardware lido pelo código."],
    checks: ["Abrir o registro original e localizar a primeira linha 'at' com o pacote da equipe.", "Reproduzir com logs adicionais (RobotLog.d) antes do ponto da falha."],
    reference: REF.logs,
  },
  {
    id: "opmode-stuck",
    category: "opmode-end",
    title: "OpMode travado",
    patterns: [/stuck in (stop|init|loop|start|runOpMode)/i, /op\s*mode.{0,40}(stuck|did not stop|failed to stop)/i, /robot will be restarted/i],
    explanation: "O OpMode não respondeu a tempo a um pedido do SDK e o Robot Controller pode ter reiniciado o robô.",
    causes: ["Laço while sem checar opModeIsActive() ou isStopRequested().", "Chamadas bloqueantes (sleep longo, espera por sensor) no init ou no stop."],
    checks: ["Garantir que todo while confira opModeIsActive().", "Evitar sleep longo; prefira temporizadores.", "Ver os registros logo antes do travamento."],
    reference: REF.common,
  },
  {
    id: "opmode-stop",
    category: "opmode-end",
    title: "OpMode encerrado",
    patterns: [/STOP\s*-\s*OPMODE/i, /emergency stop/i, /force[- ]?stop/i, /stop requested/i],
    explanation: "Registro de fim de OpMode (normal ou forçado). Útil para delimitar a partida no log.",
    causes: ["Fim normal da partida ou do teste.", "Parada de emergência acionada pelo Driver Station.", "Encerramento após erro."],
    checks: ["Conferir se houve erro logo antes do encerramento.", "Comparar o horário com o momento em que o robô parou em campo."],
  },
  {
    id: "power-low",
    category: "power",
    title: "Bateria ou tensão baixa",
    patterns: [/(low|weak).{0,15}(battery|voltage)/i, /(battery|voltage).{0,20}(low|drop|dropped|sag|critical)/i, /brown-?out/i, /under-?volt/i],
    explanation: "Há indicação de tensão baixa ou queda de alimentação.",
    causes: ["Bateria descarregada ou envelhecida.", "Conector de energia frouxo (XT30, Anderson) ou chave liga/desliga com mau contato.", "Motores puxando corrente alta ao mesmo tempo."],
    checks: ["Medir a bateria antes e depois do teste.", "Verificar a fixação dos conectores e da chave.", "Comparar com a telemetria de tensão, se houver."],
    reference: REF.guide,
  },
  {
    id: "power-reset",
    category: "power",
    title: "Reinício do hub ou do app",
    patterns: [/(hub|module).{0,30}(reset|rebooted|power cycled|restarted)/i, /(robot controller|rc app).{0,20}(restart|starting up)/i, /(watchdog|keep-?alive).{0,30}(expired|timeout|reset)/i],
    explanation: "Um hub ou o app reiniciou durante a gravação.",
    causes: ["Queda de alimentação momentânea.", "Descarga eletrostática.", "Watchdog do hub expirado por falta de comandos."],
    checks: ["Ver se há aviso de tensão ou de comunicação imediatamente antes.", "Inspecionar o aterramento e a fixação dos cabos de energia."],
    reference: REF.esd,
  },
  {
    id: "sensor-imu",
    category: "sensor",
    title: "IMU",
    patterns: [/\b(imu|bno055|bhi260\w*)\b.{0,60}(error|fail|reset|not|timeout|unable)/i, /(error|fail|reset|unable).{0,40}\b(imu|bno055|bhi260\w*)\b/i],
    explanation: "Registro de problema associado à IMU (orientação do robô).",
    causes: ["Reinício da IMU por ESD ou interferência.", "Parâmetros de orientação do hub incorretos no código.", "Inicialização da IMU repetida durante o OpMode."],
    checks: ["Conferir os parâmetros de orientação (logo e USB) do hub.", "Verificar se a IMU é inicializada uma só vez.", "Observar se a mensagem se repete durante impactos."],
    reference: REF.esd,
  },
  {
    id: "sensor-i2c",
    category: "sensor",
    title: "Sensor I2C",
    patterns: [/i2c.{0,40}(error|fail|timeout|nack|not responding|disarmed)/i, /(distance|color|touch)\s*sensor.{0,40}(error|fail|not)/i, /sensor.{0,30}(not responding|disconnected|failed)/i],
    explanation: "Um sensor (geralmente I2C) não respondeu como esperado.",
    causes: ["Cabo de sensor solto ou invertido.", "Dois sensores com o mesmo endereço no mesmo barramento I2C.", "Leituras feitas mais rápido do que o sensor suporta."],
    checks: ["Conferir porta e barramento I2C na configuração.", "Trocar o cabo do sensor.", "Reduzir a frequência de leituras no loop."],
    reference: REF.common,
  },
  {
    id: "loop-slow",
    category: "loop",
    title: "Loop lento ou travamentos",
    patterns: [/(loop|cycle).{0,20}(took too long|too slow|is slow|slow loop|overrun|running late|exceeded)/i, /slow (loop|cycle)/i,/Skipped \d+ frames/i, /\bGC\b.{0,40}(freed|paused|pause)/i, /(paused|blocking).{0,20}\d+\s?ms/i],
    explanation: "Há sinais de que o laço de controle ou o app demorou mais do que o normal.",
    causes: ["Muitas leituras de hardware por ciclo (cada leitura consome tempo).", "Telemetria excessiva ou criação de objetos no loop (coleta de lixo).", "Processamento de visão pesado na mesma thread."],
    checks: ["Medir o tempo do loop e registrar em telemetria.", "Usar leitura em bloco (bulk read) dos hubs.", "Reduzir objetos criados a cada ciclo."],
    reference: REF.guide,
  },
];

const RULE_BY_ID = new Map(RULES.map((r) => [r.id, r]));
export const getRule = (id: string) => RULE_BY_ID.get(id);

/** Regras que reconhecem a mensagem (no máximo 3, pela ordem da lista). */
export function matchRules(message: string, tag: string | null): string[] {
  const text = tag ? `${tag}: ${message}` : message;
  const out: string[] = [];
  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(text))) {
      out.push(rule.id);
      if (out.length === 3) break;
    }
  }
  // "Exception não tratada" é genérica: some quando a NPE já explica.
  if (out.includes("exception-npe")) return out.filter((id) => id !== "exception-uncaught");
  return out;
}
