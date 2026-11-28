import sroCanonical from '../../data/sroCanonical.json';
import type { DiagnosticTelemetry, Lang, ServiceIssue } from '../../types/domain';

export interface SroArticleSummary {
  kb_id: string;
  title_en: string;
  title_id: string;
  symptom_en: string;
  symptom_id: string;
  solutions_en: string[];
  solutions_id: string[];
  tools_en: string[];
  tools_id: string[];
  tech_level: { code: string; en: string };
  urgency: { code: string; en: string };
  estimated_time_label: string;
}

export interface Hypothesis {
  id: string;
  labelEn: string;
  labelId: string;
  probability: number;
}

export interface TestCatalogItem {
  id: string;
  nameEn: string;
  nameId: string;
  kind: DiagnosticTelemetry['kind'];
  sampleLabel: string;
  sampleValue: string;
  redOnGround?: boolean;
  abnormal: boolean;
  deltaEntropy: number;
  minutes: number;
  invasiveness: number;
  risk: number;
  voiScore: number;
}

export interface DiodeClassification {
  status: 'SHORT' | 'NOMINAL' | 'OPEN' | 'LEAKAGE';
  variant: 'red' | 'green' | 'amber';
  labelEn: string;
  labelId: string;
}

export function getSroArticle(kbId: string): SroArticleSummary | undefined {
  const articles = (sroCanonical as { articles?: SroArticleSummary[] }).articles ?? [];
  return articles.find((a) => a.kb_id === kbId);
}

export function classifyDiodeReading(rawValue: string): DiodeClassification {
  const trimmed = rawValue.trim().toUpperCase();
  if (trimmed === 'OL' || trimmed.includes('OPEN')) {
    return {
      status: 'OPEN',
      variant: 'amber',
      labelEn: 'OPEN (OL)',
      labelId: 'PUTUS (OL)',
    };
  }
  const numericMatch = trimmed.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (numericMatch) {
    const volts = parseFloat(numericMatch[1]);
    if (volts >= 0 && volts <= 0.015) {
      return {
        status: 'SHORT',
        variant: 'red',
        labelEn: 'SHORT (0.000–0.015V)',
        labelId: 'SHORT (0.000–0.015V)',
      };
    }
    if (volts >= 0.3 && volts <= 0.75) {
      return {
        status: 'NOMINAL',
        variant: 'green',
        labelEn: 'NOMINAL (0.300–0.750V)',
        labelId: 'NOMINAL (0.300–0.750V)',
      };
    }
  }
  return {
    status: 'LEAKAGE',
    variant: 'amber',
    labelEn: 'LEAKAGE / ABNORMAL',
    labelId: 'BOCOR / ABNORMAL',
  };
}

export function computeBayesianHypotheses(issue: ServiceIssue): Hypothesis[] {
  const baseWeights: Record<string, number> =
    issue.kbId === 'KB-C04-02' || issue.kbId === 'KB-C11-01'
      ? {
          vdd_pmic: 0.45,
          vbus_pd: 0.25,
          ldo_buck: 0.18,
          nand_soc: 0.12,
        }
      : issue.kbId === 'KB-C01-02' || issue.kbId === 'KB-C01-01'
        ? {
            vdd_pmic: 0.15,
            vbus_pd: 0.1,
            ldo_buck: 0.55,
            nand_soc: 0.2,
          }
        : {
            vdd_pmic: 0.3,
            vbus_pd: 0.3,
            ldo_buck: 0.25,
            nand_soc: 0.15,
          };

  const weights = { ...baseWeights };

  for (const t of issue.telemetry) {
    const lbl = `${t.label} ${t.value}`.toUpperCase();
    if (t.kind === 'diode_mode' && t.abnormal) {
      if (lbl.includes('VDD') || lbl.includes('PMIC') || lbl.includes('0.00')) {
        weights.vdd_pmic *= 2.4;
        weights.vbus_pd *= 0.6;
      } else {
        weights.ldo_buck *= 1.8;
      }
    } else if (t.kind === 'dcps_rail') {
      if (lbl.includes('VBUS') && t.abnormal) {
        weights.vbus_pd *= 2.2;
      } else if ((lbl.includes('VDD') || lbl.includes('PMIC')) && t.abnormal) {
        weights.vdd_pmic *= 2.1;
      } else if ((lbl.includes('BOOTROM') || lbl.includes('NAND')) && t.abnormal) {
        weights.nand_soc *= 2.5;
      } else if (!t.abnormal) {
        weights.ldo_buck *= 1.15;
      }
    } else if (t.kind === 'usb_pd' && t.abnormal) {
      weights.vbus_pd *= 2.0;
    } else if ((t.kind === 'panic_log' || t.kind === 'adb_log') && t.abnormal) {
      if (lbl.includes('NAND') || lbl.includes('SOC') || lbl.includes('PANIC')) {
        weights.nand_soc *= 2.1;
      } else {
        weights.vdd_pmic *= 1.5;
      }
    }
  }

  const total = Object.values(weights).reduce((acc, v) => acc + v, 0) || 1;
  const result: Hypothesis[] = [
    {
      id: 'vdd_pmic',
      labelEn: 'VDD_MAIN / PMIC (U3300) Rail Short',
      labelId: 'Short Jalur VDD_MAIN / PMIC (U3300)',
      probability: weights.vdd_pmic / total,
    },
    {
      id: 'vbus_pd',
      labelEn: 'VBUS / USB-PD Charging IC Fault',
      labelId: 'Gangguan IC Charging VBUS / USB-PD',
      probability: weights.vbus_pd / total,
    },
    {
      id: 'ldo_buck',
      labelEn: 'Secondary LDO / Buck or Display Rail',
      labelId: 'Jalur LDO / Buck Sekunder atau Layar',
      probability: weights.ldo_buck / total,
    },
    {
      id: 'nand_soc',
      labelEn: 'BootROM / NAND / SoC Core Fault',
      labelId: 'Gangguan BootROM / NAND / Inti SoC',
      probability: weights.nand_soc / total,
    },
  ];

  return result.sort((a, b) => b.probability - a.probability);
}

export function computeShannonEntropy(hypotheses: Hypothesis[]): number {
  return hypotheses.reduce((sum, h) => {
    if (h.probability <= 0) return sum;
    return sum - h.probability * Math.log2(h.probability);
  }, 0);
}

export function getRankedTestCatalog(): TestCatalogItem[] {
  const raw: Omit<TestCatalogItem, 'voiScore'>[] = [
    {
      id: 'TEST-USB-PD',
      nameEn: 'Inline USB-PD Ammeter & VBUS Draw',
      nameId: 'Ammeter USB-PD Inline & Arus VBUS',
      kind: 'usb_pd',
      sampleLabel: 'USB-PD Negotiated',
      sampleValue: '5.0V / 0.02A (No PD)',
      abnormal: true,
      deltaEntropy: 0.42,
      minutes: 1,
      invasiveness: 1,
      risk: 1,
    },
    {
      id: 'TEST-DIODE-VDD',
      nameEn: 'Diode Mode (redOnGround) on VDD_MAIN',
      nameId: 'Mode Dioda (redOnGround) pada VDD_MAIN',
      kind: 'diode_mode',
      sampleLabel: 'VDD_MAIN (C3301)',
      sampleValue: '0.002V',
      redOnGround: true,
      abnormal: true,
      deltaEntropy: 0.68,
      minutes: 2,
      invasiveness: 1.2,
      risk: 1,
    },
    {
      id: 'TEST-DCPS-STAGE3',
      nameEn: 'DCPS Stage 3 Power Key / PMIC Trigger',
      nameId: 'DCPS Tahap 3 Pemicu Tombol Daya / PMIC',
      kind: 'dcps_rail',
      sampleLabel: '3. Power Key/PMIC',
      sampleValue: '0.410A spike -> latch',
      abnormal: true,
      deltaEntropy: 0.55,
      minutes: 3,
      invasiveness: 1.5,
      risk: 1.2,
    },
    {
      id: 'TEST-PANIC-LOG',
      nameEn: 'Pull panic-full / adb Crash Log',
      nameId: 'Tarik Log Crash panic-full / adb',
      kind: 'panic_log',
      sampleLabel: 'panic-full signature',
      sampleValue: 'I2C0 PMIC_U3300 NACK',
      abnormal: true,
      deltaEntropy: 0.36,
      minutes: 4,
      invasiveness: 1,
      risk: 1,
    },
  ];

  return raw
    .map((item) => ({
      ...item,
      voiScore: Number(
        (item.deltaEntropy / (item.minutes * item.invasiveness * item.risk)).toFixed(3)
      ),
    }))
    .sort((a, b) => b.voiScore - a.voiScore);
}

export function scrubPiiFromLog(rawLog: string): {
  scrubbed: string;
  redactedCount: number;
  detectedFault: string;
} {
  let count = 0;
  let scrubbed = rawLog.replace(/\b\d{15}\b/g, () => {
    count += 1;
    return '[REDACTED_IMEI]';
  });
  scrubbed = scrubbed.replace(/\b(?:\+62|08)\d{8,12}\b/g, () => {
    count += 1;
    return '[REDACTED_PHONE]';
  });
  scrubbed = scrubbed.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, () => {
    count += 1;
    return '[REDACTED_EMAIL]';
  });

  let detectedFault = 'Generic Kernel / Userspace Fault';
  if (/pmic|u3300|i2c0/i.test(scrubbed)) {
    detectedFault = 'PMIC / I2C0 Power Rail NACK';
  } else if (/nand|apfs|ufs|storage/i.test(scrubbed)) {
    detectedFault = 'NAND / Storage Controller Timeout';
  } else if (/watchdog|thermal|sensor/i.test(scrubbed)) {
    detectedFault = 'Thermal / Sensor Watchdog Reset';
  }

  return { scrubbed, redactedCount: count, detectedFault };
}

export const DCPS_STAGES = [
  { stage: 1, key: 'VBUS', labelEn: '1. VBUS (5V–20V Input)', labelId: '1. VBUS (Input 5V–20V)' },
  {
    stage: 2,
    key: 'VDD_MAIN',
    labelEn: '2. VDD_MAIN / VBAT',
    labelId: '2. VDD_MAIN / VBAT',
  },
  {
    stage: 3,
    key: 'PMIC',
    labelEn: '3. Power Key / PMIC',
    labelId: '3. Tombol Daya / PMIC',
  },
  {
    stage: 4,
    key: 'LDO',
    labelEn: '4. Secondary LDO / Buck',
    labelId: '4. LDO / Buck Sekunder',
  },
  {
    stage: 5,
    key: 'BOOTROM',
    labelEn: '5. BootROM / NAND',
    labelId: '5. BootROM / NAND',
  },
];

export const SCREW_MAP_POINTS = [
  {
    id: 'S1',
    x: 42,
    y: 48,
    type: 'Tri-point Y000',
    lengthMm: '1.2mm',
    noteEn: 'Display flex shield top-left — DO NOT over-torque',
    noteId: 'Pelindung fleksibel layar kiri atas — JANGAN terlalu kencang',
  },
  {
    id: 'S2',
    x: 138,
    y: 48,
    type: 'Phillips #000',
    lengthMm: '1.6mm',
    noteEn: 'Earpiece / FaceID sensor bracket',
    noteId: 'Braket sensor Earpiece / FaceID',
  },
  {
    id: 'S3',
    x: 90,
    y: 112,
    type: 'Standoff Screw',
    lengthMm: '2.1mm',
    noteEn: 'Logic board mid-standoff (keep in magnetic mat zone B)',
    noteId: 'Standoff tengah mainboard (simpan di zona magnet B)',
  },
  {
    id: 'S4',
    x: 72,
    y: 205,
    type: 'Pentalobe P2',
    lengthMm: '6.8mm',
    noteEn: 'Bottom left chassis — verify gasket before sealing',
    noteId: 'Sasis kiri bawah — cek gasket sebelum segel',
  },
  {
    id: 'S5',
    x: 108,
    y: 205,
    type: 'Pentalobe P2',
    lengthMm: '6.8mm',
    noteEn: 'Bottom right chassis',
    noteId: 'Sasis kanan bawah',
  },
];

export function getSopStepsForIssue(issue: ServiceIssue, lang: Lang): string[] {
  const article = getSroArticle(issue.kbId);
  if (article) {
    const base = lang === 'en' ? article.solutions_en : article.solutions_id;
    return [
      lang === 'en'
        ? 'ESD strap & preflight safety check verified'
        : 'Gelang ESD & pengecekan keselamatan pra-eksekusi terverifikasi',
      ...base,
      lang === 'en'
        ? 'Re-seal frame gasket & run post-repair calibration'
        : 'Pasang ulang segel frame & jalankan kalibrasi pasca-perbaikan',
    ];
  }
  return lang === 'en'
    ? [
        'ESD strap & preflight safety check verified',
        'Disconnect battery FPC before component work',
        'Install replacement part & verify connector seating',
        'Re-seal frame gasket & run post-repair calibration',
      ]
    : [
        'Gelang ESD & pengecekan keselamatan pra-eksekusi terverifikasi',
        'Lepas fleksibel baterai sebelum pengerjaan komponen',
        'Pasang suku cadang pengganti & cek dudukan konektor',
        'Pasang ulang segel frame & jalankan kalibrasi pasca-perbaikan',
      ];
}
