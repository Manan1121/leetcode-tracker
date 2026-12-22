import { NextRequest, NextResponse } from 'next/server';

const SEARCH_QUERY = `
  query searchProblems($keywords: String) {
    problemsetQuestionList: questionList(
      categorySlug: "algorithms"
      limit: 100
      skip: 0
      filters: { searchKeywords: $keywords }
    ) {
      questions: data {
        questionFrontendId
        title
        titleSlug
        difficulty
        isPaidOnly
      }
    }
  }
`;

const DIFFICULTY_LEVELS = { Easy: 1, Medium: 2, Hard: 3 } as const;

interface Question {
  questionFrontendId: string;
  title: string;
  titleSlug: string;
  difficulty: keyof typeof DIFFICULTY_LEVELS;
  isPaidOnly: boolean;
}

export async function GET(request: NextRequest) {
  const keywords = request.nextUrl.searchParams.get('q')?.trim().slice(0, 100);
  if (!keywords) {
    return NextResponse.json({ error: 'Missing search query' }, { status: 400 });
  }

  try {
    const response = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: SEARCH_QUERY, variables: { keywords } }),
      // Cache for 1 hour
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      throw new Error(`LeetCode responded with ${response.status}`);
    }

    const { data } = await response.json();
    const questions: Question[] | undefined = data?.problemsetQuestionList?.questions;
    if (!questions) {
      throw new Error('Unexpected response from LeetCode');
    }

    return NextResponse.json({
      stat_status_pairs: questions.map((question) => ({
        stat: {
          question__title: question.title,
          question__title_slug: question.titleSlug,
          frontend_question_id: Number(question.questionFrontendId),
        },
        difficulty: { level: DIFFICULTY_LEVELS[question.difficulty] },
        paid_only: question.isPaidOnly,
      })),
    });
  } catch (error) {
    console.error('LeetCode API error:', error);
    return NextResponse.json({ error: 'LeetCode search is unavailable' }, { status: 502 });
  }
}
