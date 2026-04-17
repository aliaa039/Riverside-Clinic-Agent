import { db } from "./index";

export interface ExtractedState {
    session_id: string;
    patient_name: string | null;
    symptoms: string | null;
    doctor_type: string | null;
    provider_name: string | null;
    preferred_date: string | null;
    preferred_time: string | null;
}

export const getState = (sessionId: string): ExtractedState => {
    const row = db.query(
        `SELECT * FROM extracted_state WHERE session_id = ?`
    ).get(sessionId) as ExtractedState | null;

    return row ?? {
        session_id: sessionId,
        patient_name: null,
        symptoms: null,
        doctor_type: null,
        provider_name: null,
        preferred_date: null,
        preferred_time: null,
    };
};

/** Merge a partial patch into the existing state — never overwrites with null */
export const mergeState = (sessionId: string, patch: Partial<Omit<ExtractedState, "session_id">>): void => {
    const current = getState(sessionId);

    const next: ExtractedState = {
        session_id: sessionId,
        patient_name: patch.patient_name ?? current.patient_name,
        symptoms: patch.symptoms ?? current.symptoms,
        doctor_type: patch.doctor_type ?? current.doctor_type,
        provider_name: patch.provider_name ?? current.provider_name,
        preferred_date: patch.preferred_date ?? current.preferred_date,
        preferred_time: patch.preferred_time ?? current.preferred_time,
    };

    db.run(
        `INSERT INTO extracted_state
        (session_id, patient_name, symptoms, doctor_type, provider_name, preferred_date, preferred_time, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(session_id) DO UPDATE SET
        patient_name   = excluded.patient_name,
        symptoms       = excluded.symptoms,
        doctor_type    = excluded.doctor_type,
        provider_name  = excluded.provider_name,
        preferred_date = excluded.preferred_date,
        preferred_time = excluded.preferred_time,
        updated_at     = CURRENT_TIMESTAMP`,
        [
            next.session_id,
            next.patient_name,
            next.symptoms,
            next.doctor_type,
            next.provider_name,
            next.preferred_date,
            next.preferred_time,
        ]
    );
};