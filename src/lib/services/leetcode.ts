interface LeetCodeProblem {
  stat: {
    question__title: string;
    question__title_slug: string;
    frontend_question_id: number;
  };
  difficulty: {
    level: number;
  };
  paid_only: boolean;
}

interface LeetCodeResponse {
  stat_status_pairs: LeetCodeProblem[];
}

class LeetCodeService {
  async searchProblem(query: string): Promise<LeetCodeProblem | null> {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) {
      return null;
    }

    const response = await fetch(`/api/leetcode-proxy?q=${encodeURIComponent(cleanQuery)}`);
    if (!response.ok) {
      throw new Error('LeetCode search failed');
    }
    const { stat_status_pairs: problems }: LeetCodeResponse = await response.json();

    // A plain number is a problem ID (the number users see on LeetCode)
    if (/^\d+$/.test(cleanQuery)) {
      const problemById = problems.find(p => p.stat.frontend_question_id === Number(cleanQuery));
      if (problemById) {
        return problemById;
      }
    }

    return problems.find(p =>
      p.stat.question__title.toLowerCase().includes(cleanQuery) ||
      p.stat.question__title_slug.toLowerCase().includes(cleanQuery)
    ) ?? null;
  }
}

export const leetcodeService = new LeetCodeService();
export type { LeetCodeProblem };
