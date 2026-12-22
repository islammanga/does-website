// Before any test: make sure the site under test is wired to the marked TEST database.
import { testDb, users } from "./helpers";

export default async function globalSetup() {
  users(); // the accounts exist (npm run test:setup)
  const { error } = await testDb().from("_dose_staging").select("created_at").limit(1);
  if (error) throw new Error("STOP: the database in .env.test.local is not the marked test copy. Run npm run test:setup on a new, empty Supabase project first.");
}
