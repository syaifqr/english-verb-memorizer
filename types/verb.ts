export type Verb = {
  id: string;
  v1: string;
  v2: string;
  v3: string;
  meaning_id: string;
  level: string;
  category: string;
  verb_type: string;
  batch_number: number;
  study_date?: string;
  example_v1?: string | null;
  example_v2?: string | null;
  example_v3?: string | null;
};

export type DictionaryInfo = {
  pronunciation: string;
  definition: string;
  example: string;
};
