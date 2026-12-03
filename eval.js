
const fs = require('fs');

// 1. Load test data
function loadTestSet(path) {
  const lines = fs.readFileSync(path, 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1);

  return lines.map(line => {
    const [query, ids] = line.split(',');
    return {
      query: query.trim(),
      correctIds: ids.split(';').map(Number)
    };
  });
}

const testSet = loadTestSet('test-set.csv');

const results = JSON.parse(
  fs.readFileSync('search-results.json', 'utf8')
);

// 2. Calculate reciprocal rank
function reciprocalRank(rankedIds, correctIds) {
  const rank = rankOf(rankedIds, correctIds);
  return rank ? 1 / rank : 0;
}

// Find the first correct result's rank
function rankOf(rankedIds, correctIds) {
  for (let i = 0; i < rankedIds.length; i++) {
    if (correctIds.includes(Number(rankedIds[i]))) {
      return i + 1;
    }
  }

  return null;
}

// 3. Evaluation loop
let keywordMRR = 0;
let semanticMRR = 0;
let keywordHits = 0;
let semanticHits = 0;

const rows = [];

for (const { query, correctIds } of testSet) {
  const rankedLists = results[query];

  if (!rankedLists) {
    throw new Error(`Missing search results for: ${query}`);
  }

  const keywordRank = rankOf(rankedLists.keyword, correctIds);
  const semanticRank = rankOf(rankedLists.semantic, correctIds);

  const keywordRR = reciprocalRank(rankedLists.keyword, correctIds);
  const semanticRR = reciprocalRank(rankedLists.semantic, correctIds);

  keywordMRR += keywordRR;
  semanticMRR += semanticRR;

  if (keywordRR > 0) keywordHits++;
  if (semanticRR > 0) semanticHits++;

  rows.push({
    query,
    keywordRank: keywordRank || 'miss',
    semanticRank: semanticRank || 'miss'
  });
}

// Calculate averages
keywordMRR /= testSet.length;
semanticMRR /= testSet.length;

const keywordRecall = keywordHits / testSet.length;
const semanticRecall = semanticHits / testSet.length;

// 4. Print Markdown comparison table
console.log('| Query | Keyword rank | Semantic rank |');
console.log('|---|---|---|');

for (const row of rows) {
  console.log(
    `| ${row.query} | ${row.keywordRank} | ${row.semanticRank} |`
  );
}

console.log(
  `| **Summary** | **MRR ${keywordMRR.toFixed(2)} · Recall@10 ${keywordRecall.toFixed(2)}** | **MRR ${semanticMRR.toFixed(2)} · Recall@10 ${semanticRecall.toFixed(2)}** |`
);
