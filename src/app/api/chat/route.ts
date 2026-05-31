import { NextRequest, NextResponse } from 'next/server';
import { processQuery } from '@/lib/data-model';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages } = body as { messages: Array<{ role: string; content: string }> };

    if (!messages || messages.length === 0) {
      return NextResponse.json(
        { error: 'No messages provided' },
        { status: 400 }
      );
    }

    const lastMessage = messages[messages.length - 1];
    const userQuery = lastMessage.content;

    // Process the query through the data model
    const result = processQuery(userQuery);

    // Build a rich response
    let formattedData = '';
    if (result.data) {
      switch (result.type) {
        case 'trend': {
          const trends = result.data as Array<{ year: number; value: number }>;
          formattedData = trends.map(t => `  ${t.year}: ${t.value}`).join('\n');
          break;
        }
        case 'ranking': {
          const ranks = result.data as Array<{ state: string; value: number; rank: number }>;
          formattedData = ranks.map(r => `  ${r.rank}. ${r.state}: ${r.value}`).join('\n');
          break;
        }
        case 'zone_comparison': {
          const zones = result.data as Array<{ zone: string; average: number }>;
          formattedData = zones.map(z => `  ${z.zone}: ${z.average}`).join('\n');
          break;
        }
        default:
          break;
      }
    }

    const response = {
      role: 'assistant',
      content: result.summary,
      structuredData: result.type !== 'general' ? result : null,
      formattedData: formattedData || null,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      {
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your query. Please try rephrasing your question. You can ask about health indicators for any Nigerian state, compare zones, or view trends over time.',
        structuredData: null,
        formattedData: null,
      },
      { status: 500 }
    );
  }
}
