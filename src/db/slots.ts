import { db } from "./index";

export interface Slot {
    id: number;
    date: string;
    display_time: string;
    provider_name: string;
}

const PROVIDERS = [
    { name: "Dr. Alyaa Emad", times: ["09:00 AM", "11:00 AM", "03:00 PM"], days: [1, 2, 3, 4, 5] },
    { name: "Dr. Carlos Martinez", times: ["10:00 AM", "01:00 PM", "04:00 PM"], days: [1, 2, 3, 4] },
    { name: "Dr. Sofia Chen", times: ["08:30 AM", "02:00 PM", "04:30 PM"], days: [1, 2, 3, 4, 5] },
];

const isGenerated = (date: string): boolean =>
    !!db.query(`SELECT 1 FROM generated_dates WHERE date = ?`).get(date);

// توليد المواعيد مع الحفاظ على القديم
const generate = (date: string): void => {
    const dow = new Date(date).getDay();
    if (dow === 0 || dow === 6) return;

    for (const p of PROVIDERS) {
        if (!p.days.includes(dow)) continue;
        for (const t of p.times) {
            // ركز في أسماء العواميد هنا: date, display_time, provider_name
            db.run(
                `INSERT OR IGNORE INTO slots (date, display_time, provider_name) VALUES (?, ?, ?)`,
                [date, t, p.name]
            );
        }
    }
    db.run(`INSERT OR IGNORE INTO generated_dates (date) VALUES (?)`, [date]);
};

export const getSlots = (date: string, providerName?: string): Slot[] => {
    // 🚨 تأكد من التوليد أولاً
    if (!isGenerated(date)) {
        console.log(`✨ Generating slots for ${date}...`);
        generate(date);
    }

    let results: Slot[];

    if (providerName) {
        results = db.query(
            `SELECT * FROM slots WHERE date = ? AND provider_name LIKE ?`
        ).all(date, `%${providerName}%`) as Slot[];
    } else {
        results = db.query(`SELECT * FROM slots WHERE date = ?`).all(date) as Slot[];
    }

    // 🚨 سطر المراقبة الأهم: هيطبع لك الـ IDs الحقيقية في الـ Terminal
    console.log(`🔍 Found ${results.length} slots in DB for ${date}:`, 
        results.map(s => `[ID: ${s.id} | ${s.display_time}]`)
    );

    return results;
};

export const deleteSlot = (slotId: number): void => {
    const idNum = Number(slotId); 
    
    // تنفيذ الحذف
    const result = db.run(`DELETE FROM slots WHERE id = ?`, [idNum]);
    
    if (result.changes > 0) {
        console.log(`✅ Success: Slot ${idNum} deleted from database.`);
    } else {
        // لو فشل، بنطبع تحذير ونعرض اللي موجود في الداتا بيز حالياً عشان نفهم ليه فشل
        console.error(`❌ Failed: Slot ${idNum} not found.`);
        const allRemaining = db.query(`SELECT id FROM slots LIMIT 5`).all();
        console.log(`Current IDs in DB (first 5):`, allRemaining.map((r: any) => r.id));
    }
};