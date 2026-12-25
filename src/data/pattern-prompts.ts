import type { PatternId } from "@/lib/core/patterns";

/**
 * One-line descriptions, in our own words, for practicing recognition.
 * `also` lists patterns that would work too, so they're never offered as wrong answers.
 */
export interface Prompt {
  slug: string;
  text: string;
  why: string;
  also?: PatternId[];
}

export const PROMPTS: Prompt[] = [
  { slug: "contains-duplicate", text: "Say whether any value in a list appears more than once.", why: "“Seen before?” is a set lookup.", also: ["two-pointers"] },
  { slug: "valid-anagram", text: "Decide whether two words use exactly the same letters.", why: "Count the letters of each and compare." },
  { slug: "two-sum", text: "In an unsorted list, find the positions of two numbers that add up to a target.", why: "Unsorted, and you need positions, so remember each value's index.", also: ["two-pointers"] },
  { slug: "group-anagrams", text: "Sort a pile of words into groups that are rearrangements of each other.", why: "Grouping by a shared key is a dictionary." },
  { slug: "longest-consecutive-sequence", text: "Find the longest run of consecutive values in an unsorted list, in linear time.", why: "Linear time rules out sorting. A set answers “is n + 1 here?”", also: ["graphs"] },
  { slug: "product-of-array-except-self", text: "For every position, give the product of all the other numbers, without dividing.", why: "Precompute the products before and after each position.", also: ["dp-1d"] },
  { slug: "valid-palindrome", text: "Check whether a sentence reads the same backwards, ignoring punctuation.", why: "Compare from both ends and move inwards.", also: ["stack"] },
  { slug: "3sum", text: "List every unique set of three numbers that adds up to zero.", why: "Sort, fix one number, then close in on the other two from both ends.", also: ["arrays-hashing"] },
  { slug: "container-with-most-water", text: "Pick two vertical lines that hold the most water between them.", why: "Start widest. Only moving the shorter side can help.", also: ["greedy"] },
  { slug: "longest-substring-without-repeating-characters", text: "Find the longest stretch of a string with no repeated letter.", why: "Longest contiguous stretch under a rule.", also: ["two-pointers"] },
  { slug: "longest-repeating-character-replacement", text: "You may change up to k letters. How long a stretch of one letter can you make?", why: "Grow the stretch while the letters to change stay within k.", also: ["two-pointers"] },
  { slug: "minimum-window-substring", text: "Find the shortest stretch of one string containing every letter of another.", why: "Shortest contiguous stretch under a rule.", also: ["two-pointers"] },
  { slug: "best-time-to-buy-and-sell-stock", text: "Given daily prices, find the best profit from buying once and selling later.", why: "Keep the cheapest day so far on the left, and move right.", also: ["greedy", "dp-1d", "two-pointers"] },
  { slug: "valid-parentheses", text: "Check that every bracket in a string is closed in the right order.", why: "The last one opened must be the first one closed." },
  { slug: "find-minimum-in-rotated-sorted-array", text: "A sorted list was cut and its halves swapped. Find the smallest value in O(log n).", why: "O(log n), and one half is always in order." },
  { slug: "search-in-rotated-sorted-array", text: "Find a value in a sorted list that was rotated at an unknown point, in O(log n).", why: "Work out which half is sorted, and whether the target is in it." },
  { slug: "koko-eating-bananas", text: "Find the slowest eating speed that still finishes every pile within h hours.", why: "If a speed works, every faster one does too. Search over the answers." },
  { slug: "reverse-linked-list", text: "Turn a singly linked list around in place.", why: "Rewire each next pointer, saving the following node first." },
  { slug: "linked-list-cycle", text: "Find out whether following next pointers ever loops back, using constant memory.", why: "A fast and a slow pointer meet only if there's a loop.", also: ["two-pointers", "arrays-hashing"] },
  { slug: "remove-nth-node-from-end-of-list", text: "Delete the n-th node from the end of a linked list in a single pass.", why: "Keep two pointers n nodes apart, with a dummy node in front.", also: ["two-pointers"] },
  { slug: "reorder-list", text: "Weave the second half of a linked list, backwards, into the first half.", why: "Find the middle, reverse the second half, then merge.", also: ["two-pointers", "stack"] },
  { slug: "maximum-depth-of-binary-tree", text: "How many levels does a binary tree have?", why: "One more than the deeper of the two subtrees.", also: ["graphs"] },
  { slug: "validate-binary-search-tree", text: "Check that a binary tree obeys search-tree ordering everywhere.", why: "Pass an allowed range down to each child." },
  { slug: "lowest-common-ancestor-of-a-binary-search-tree", text: "Find the deepest node that sits above two given nodes in a search tree.", why: "Walk down until the two values split to different sides.", also: ["binary-search"] },
  { slug: "binary-tree-level-order-traversal", text: "List a binary tree's values one level at a time.", why: "A queue, handling one full level per round.", also: ["graphs"] },
  { slug: "binary-tree-maximum-path-sum", text: "Find the largest total along any connected path in a binary tree.", why: "Each node hands up its best single branch and checks the bend through itself.", also: ["dp-1d"] },
  { slug: "merge-intervals", text: "Combine all overlapping time ranges into as few as possible.", why: "Sort by start and compare with the last one kept.", also: ["greedy", "stack"] },
  { slug: "meeting-rooms-ii", text: "Given meeting times, how many rooms do you need at once?", why: "Count how many ranges are open at the busiest moment.", also: ["heap", "greedy", "two-pointers"] },
  { slug: "non-overlapping-intervals", text: "Remove as few time ranges as possible so that none overlap.", why: "Sort by end and keep whatever finishes first.", also: ["greedy", "dp-1d"] },
  { slug: "find-median-from-data-stream", text: "Numbers keep arriving. Report the middle value at any moment.", why: "Keep the lower half and upper half, each with its edge on top.", also: ["binary-search"] },
  { slug: "k-closest-points-to-origin", text: "Return the k points nearest to the center.", why: "Top k: keep only the best k as you go.", also: ["math-geometry"] },
  { slug: "last-stone-weight", text: "Keep smashing the two heaviest stones together until at most one is left.", why: "Repeatedly take the largest while new ones are added." },
  { slug: "combination-sum", text: "List every combination of given numbers that adds up to a target, reusing numbers freely.", why: "“List every” means trying choices and undoing them.", also: ["dp-1d", "dp-2d"] },
  { slug: "subsets", text: "List every possible selection from a small set of distinct numbers.", why: "Take it or leave it, for each number in turn.", also: ["bit-manipulation"] },
  { slug: "permutations", text: "List every order in which a few distinct numbers can be arranged.", why: "Choose, go deeper, undo." },
  { slug: "word-search", text: "Can a word be traced through neighboring letters of a grid without reusing a cell?", why: "Try each direction and unmark the cell on the way back.", also: ["graphs", "tries"] },
  { slug: "implement-trie-prefix-tree", text: "Build a store of words that can tell whether any word begins with a given prefix.", why: "Shared prefixes become shared paths.", also: ["arrays-hashing"] },
  { slug: "word-search-ii", text: "Find which of thousands of words can be traced through a grid of letters.", why: "Search all the words at once by walking a shared prefix tree.", also: ["backtracking", "graphs"] },
  { slug: "number-of-islands", text: "Count the separate patches of land on a map made of land and water cells.", why: "Start a search at each unvisited patch and count the starts." },
  { slug: "clone-graph", text: "Make a full copy of a network of linked nodes.", why: "Visit each node once, keeping a map from original to copy.", also: ["arrays-hashing"] },
  { slug: "course-schedule", text: "Some courses require others first. Is it possible to finish them all?", why: "Dependencies are arrows. You're looking for a cycle.", also: ["advanced-graphs"] },
  { slug: "pacific-atlantic-water-flow", text: "From which cells of a height map can rain reach both oceans?", why: "Search inwards from each ocean and keep the overlap." },
  { slug: "rotting-oranges", text: "Rot spreads to neighboring fruit each minute. How long until everything is rotten?", why: "Equal steps spreading from many starts: breadth-first." },
  { slug: "network-delay-time", text: "Links take different times. How long until a signal reaches every machine?", why: "Shortest paths with different costs: Dijkstra.", also: ["graphs", "heap"] },
  { slug: "alien-dictionary", text: "Work out an unknown alphabet's order from a sorted list of its words.", why: "Neighboring words give before-and-after rules. Then sort the letters by them.", also: ["graphs"] },
  { slug: "min-cost-to-connect-all-points", text: "Join every point into one network using the least total length.", why: "Connecting everything for the least total is a minimum spanning tree.", also: ["graphs", "heap", "greedy", "math-geometry"] },
  { slug: "climbing-stairs", text: "You can climb one or two steps at a time. In how many ways can you reach the top?", why: "The ways to a step are the ways to the two before it.", also: ["math-geometry"] },
  { slug: "house-robber", text: "Choose numbers from a row for the biggest total, never two next to each other.", why: "For each one: skip it, or take it plus the best from two back." },
  { slug: "coin-change", text: "Make an amount with the fewest coins, given any set of coin values.", why: "Greedy fails for odd coin sets. Build up the best for every smaller amount.", also: ["graphs", "dp-2d"] },
  { slug: "word-break", text: "Can a string be split entirely into words from a dictionary?", why: "Each position depends on whether an earlier one could be reached.", also: ["tries", "backtracking", "graphs"] },
  { slug: "longest-increasing-subsequence", text: "Find the longest rising sequence you can get by deleting numbers from a list.", why: "Not contiguous, so no window. The best ending here builds on earlier bests.", also: ["binary-search", "dp-2d", "greedy"] },
  { slug: "decode-ways", text: "Letters were turned into numbers from 1 to 26. In how many ways can a digit string be read back?", why: "“How many ways”, from the last one or two digits.", also: ["backtracking"] },
  { slug: "unique-paths", text: "Moving only right or down, how many routes cross a grid?", why: "Each cell is the sum of the cell above and the cell to its left.", also: ["math-geometry", "dp-1d"] },
  { slug: "longest-common-subsequence", text: "Find the longest sequence of letters that appears, in order, in both of two strings.", why: "Two strings means two positions, so a table.", also: ["dp-1d"] },
  { slug: "edit-distance", text: "Turn one word into another with the fewest inserts, deletes and replacements.", why: "Compare every prefix of one with every prefix of the other.", also: ["dp-1d"] },
  { slug: "maximum-subarray", text: "Find the largest total of any run of neighboring numbers, some of them negative.", why: "Drop the running total as soon as it stops helping.", also: ["dp-1d", "arrays-hashing"] },
  { slug: "jump-game", text: "Each number is the longest jump you may take from there. Can you reach the end?", why: "Only the furthest reachable spot matters.", also: ["dp-1d", "graphs"] },
  { slug: "gas-station", text: "On a circular route with fuel stops, find the start that gets you all the way round.", why: "If you run dry, no earlier start in that stretch works either." },
  { slug: "number-of-1-bits", text: "Count how many ones a number has when written in binary.", why: "Clear the lowest one repeatedly." },
  { slug: "missing-number", text: "A list holds all of 0 to n except one. Find it with constant memory.", why: "XOR cancels everything that has a match.", also: ["math-geometry", "arrays-hashing", "binary-search"] },
  { slug: "single-number", text: "Every number appears twice except one. Find it without extra memory.", why: "Pairs cancel under XOR.", also: ["arrays-hashing"] },
  { slug: "rotate-image", text: "Turn a square picture by 90 degrees without a second grid.", why: "A flip and a mirror give a rotation." },
  { slug: "spiral-matrix", text: "Read a grid from the outside in, going round and round.", why: "Four edges that move inwards after each side." },
  { slug: "set-matrix-zeroes", text: "Wherever a grid has a zero, clear its whole row and column, using almost no extra memory.", why: "Use the first row and column to hold the marks.", also: ["arrays-hashing"] },
];
