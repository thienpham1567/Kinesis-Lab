import { serveMockAnswers } from "@/lib/ncsf-mock-answers";
import { downloadNcsfMock } from "@/lib/ncsf-mock-storage";

export async function GET() {
  return serveMockAnswers({
    download: downloadNcsfMock,
  });
}
