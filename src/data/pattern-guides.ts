import type { PatternId } from "@/lib/core/patterns";

export interface PatternGuide {
  idea: string;
  /** What in a problem should make you think of it */
  cues: string[];
  template: string;
  traps: string[];
  cost: string;
}

export const GUIDES: Record<PatternId, PatternGuide> = {
  "arrays-hashing": {
    idea: "Trade memory for time: remember what you've seen so each lookup is instant instead of another loop.",
    cues: ["You need to know whether something appeared before", "Counting, grouping or finding duplicates", "The obvious answer compares every pair"],
    template: `def two_sum(nums, target):
    seen = {}                      # value -> index
    for i, n in enumerate(nums):
        if target - n in seen:     # look before you store
            return [seen[target - n], i]
        seen[n] = i`,
    traps: ["Storing an item before checking, so it matches itself", "Using a list as a dictionary key: turn it into a tuple first", "Forgetting that the memory counts when asked for complexity"],
    cost: "O(n) time and O(n) memory for one pass.",
  },
  "two-pointers": {
    idea: "Walk two positions through ordered data, and let each comparison rule out a whole group of answers.",
    cues: ["The input is sorted, or sorting it does no harm", "Finding a pair or triple with some sum", "Comparing from both ends, as in palindromes"],
    template: `def pair_with_sum(nums, target):   # nums is sorted
    left, right = 0, len(nums) - 1
    while left < right:
        total = nums[left] + nums[right]
        if total == target:
            return [left, right]
        if total < target:
            left += 1              # need more
        else:
            right -= 1             # need less`,
    traps: ["Sorting when the answer needs original positions", "Not skipping equal values when results must be unique", "Moving a pointer without being able to say why that's safe"],
    cost: "O(n) after sorting, O(n log n) if you have to sort. O(1) extra memory.",
  },
  "sliding-window": {
    idea: "Keep a stretch of the input that satisfies a rule, growing it on the right and shrinking it on the left.",
    cues: ["Longest or shortest substring or subarray", "The items must be next to each other", "Adding an item only ever pushes the rule one way"],
    template: `def longest(s):
    count, left, best = {}, 0, 0
    for right, c in enumerate(s):
        count[c] = count.get(c, 0) + 1
        while count[c] > 1:        # window breaks the rule
            count[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best`,
    traps: ["Sums with negative numbers: shrinking no longer works, so use prefix sums", "Recording the answer before the window is valid again", "Recounting the window at every step"],
    cost: "O(n): each item enters once and leaves once.",
  },
  stack: {
    idea: "Set unfinished work aside, and come back to the most recent piece first.",
    cues: ["Matching or nested pairs", "The next greater or smaller item", "Evaluating or undoing in reverse order"],
    template: `def next_greater(nums):
    answer = [-1] * len(nums)
    stack = []                     # indexes still waiting
    for i, n in enumerate(nums):
        while stack and nums[stack[-1]] < n:
            answer[stack.pop()] = n
        stack.append(i)
    return answer`,
    traps: ["Popping without checking the stack is non-empty", "Ignoring what is left on the stack at the end", "Storing values when you need distances: store indexes"],
    cost: "O(n) time, since each item is pushed and popped at most once. O(n) memory.",
  },
  "binary-search": {
    idea: "Ask a yes-or-no question whose answer flips once, and halve the range until you find where.",
    cues: ["Sorted input, or sorted then rotated", "The problem asks for O(log n)", "The smallest value that works, where anything larger works too"],
    template: `def first_true(low, high, works):
    # works(x) is False, False, ..., True, True
    while low < high:
        mid = (low + high) // 2
        if works(mid):
            high = mid             # mid may be the answer
        else:
            low = mid + 1
    return low`,
    traps: ["Mixing two styles of bounds, which loops forever", "Not noticing you can search over answers, not only positions", "Assuming the answer always exists"],
    cost: "O(log n), times the cost of one check.",
  },
  "linked-list": {
    idea: "Rewire pointers one at a time, always saving the next node before you overwrite the link.",
    cues: ["Reversing, merging or removing nodes in place", "Finding the middle or a loop with fast and slow pointers", "The head itself might change"],
    template: `def reverse(head):
    previous = None
    while head:
        following = head.next      # save it first
        head.next = previous
        previous, head = head, following
    return previous`,
    traps: ["Losing the rest of the list by overwriting next too soon", "Special-casing the head: a dummy node in front avoids it", "Leaving an old link behind that makes a loop"],
    cost: "O(n) time and usually O(1) memory.",
  },
  trees: {
    idea: "Decide what each node needs from its children and what it hands to its parent. Recursion does the rest.",
    cues: ["The input is a tree", "The answer for a node depends on its subtrees", "Level by level means a queue instead"],
    template: `def depth(node):
    if not node:
        return 0                   # what an empty tree gives
    left = depth(node.left)
    right = depth(node.right)
    return 1 + max(left, right)    # what this node hands up`,
    traps: ["Mixing up what you return with the best answer so far", "Checking a search tree against the parent only, not the full range", "Forgetting that a very lopsided tree is as deep as it is large"],
    cost: "O(n) time. Memory is the height: O(log n) if balanced, O(n) at worst.",
  },
  intervals: {
    idea: "Sort by start or by end, then sweep once, comparing each interval only with the last one kept.",
    cues: ["Ranges with a start and an end", "Overlaps, gaps, or merging", "How many things happen at the same time"],
    template: `def merge(intervals):
    intervals.sort()
    merged = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= merged[-1][1]:             # overlaps
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,
    traps: ["Not asking whether touching ends count as overlap", "Forgetting max: the earlier interval may end later", "Sorting by start when removing the fewest needs sorting by end"],
    cost: "O(n log n) for the sort, then O(n).",
  },
  heap: {
    idea: "Keep only the smallest or largest item within reach, without ever fully sorting.",
    cues: ["The top k, or the k-th largest", "Repeatedly taking the best item while new ones arrive", "Merging several sorted sources"],
    template: `import heapq

def k_largest(nums, k):
    heap = []                      # smallest of the best k on top
    for n in nums:
        heapq.heappush(heap, n)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap`,
    traps: ["Python only has a min-heap: negate values for a max-heap", "Keeping everything when k items are enough", "Ties comparing the next field, which may not be comparable"],
    cost: "O(n log k) time and O(k) memory.",
  },
  backtracking: {
    idea: "Build an answer one choice at a time, and undo the choice when that branch is finished.",
    cues: ["All combinations, subsets, permutations or arrangements", "Input sizes are small, around 20 or less", "Choices depend on the choices before them"],
    template: `def subsets(nums):
    result, path = [], []
    def explore(start):
        result.append(path[:])     # copy, not the live list
        for i in range(start, len(nums)):
            path.append(nums[i])   # choose
            explore(i + 1)
            path.pop()             # undo
    explore(0)
    return result`,
    traps: ["Saving the live list instead of a copy", "Forgetting to undo a visited mark", "Not sorting first when duplicates must be skipped"],
    cost: "Exponential: O(n × 2^n) to list every subset, O(n × n!) for every permutation.",
  },
  graphs: {
    idea: "Turn it into nodes and connections, then visit everything reachable exactly once.",
    cues: ["Grids, networks or dependencies", "Connected areas, or whether you can get there", "Fewest steps when every step costs the same: use BFS"],
    template: `from collections import deque

def reach(start, neighbors):
    seen = {start}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for nxt in neighbors(node):
            if nxt not in seen:
                seen.add(nxt)      # mark when added
                queue.append(nxt)
    return seen`,
    traps: ["Marking nodes when you take them out, so they queue up twice", "Forgetting parts that aren't connected to the start", "Using depth-first search for the shortest path"],
    cost: "O(nodes + edges). For a grid, O(rows × columns).",
  },
  "dp-1d": {
    idea: "Answer smaller versions of the same question once, and build the full answer from them.",
    cues: ["How many ways, or the best total", "The same smaller question keeps coming back", "Each step's choice depends on the last one or two results"],
    template: `def rob(nums):
    skip, take = 0, 0              # best without / with the last
    for n in nums:
        skip, take = max(skip, take), skip + n
    return max(skip, take)`,
    traps: ["Coding before saying in words what dp[i] means", "Getting the starting values wrong", "Being greedy when an earlier choice can cost you later"],
    cost: "Number of states × work per state, often O(n) or O(n²).",
  },
  greedy: {
    idea: "Take the best step available now, when you can argue it never hurts later.",
    cues: ["One pass seems enough, tracking a best or furthest value", "Swapping any other choice for this one never makes things worse", "It looks like DP, but only one result matters at each step"],
    template: `def can_reach_end(jumps):
    furthest = 0
    for i, jump in enumerate(jumps):
        if i > furthest:
            return False           # can't get here
        furthest = max(furthest, i + jump)
    return True`,
    traps: ["Not looking for a counterexample first", "Being unable to say why it works when asked", "Resetting a running total at the wrong moment"],
    cost: "Usually O(n), or O(n log n) with a sort.",
  },
  tries: {
    idea: "Store words as paths of letters, so everything that shares a prefix shares its nodes.",
    cues: ["Many words searched by prefix", "Autocomplete or wildcard search", "Looking for many words at once in a grid"],
    template: `class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        node = self.root
        for c in word:
            node = node.setdefault(c, {})
        node["$"] = True           # a word ends here
    def starts_with(self, prefix):
        node = self.root
        for c in prefix:
            if c not in node:
                return False
            node = node[c]
        return True`,
    traps: ["Not marking where words end, so prefixes count as words", "Using one where a plain set of words would do", "Not cutting off finished branches when searching a grid"],
    cost: "O(length of the word) per operation. Memory up to the total number of letters.",
  },
  "dp-2d": {
    idea: "The same as 1-D, but two things change at once, so the answers fill a table.",
    cues: ["Comparing two strings", "Counting or pricing paths through a grid", "Picking items with a limit on the total"],
    template: `def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]`,
    traps: ["Off by one between the table and the strings", "Making rows with [[0] * n] * m, which are all the same row", "Filling cells before the ones they need"],
    cost: "O(m × n) time. Memory often drops to one row.",
  },
  "bit-manipulation": {
    idea: "Treat a number as a row of switches, and use rules like x ^ x = 0 to do the work.",
    cues: ["Everything appears twice except one", "Counting or reversing bits", "No extra memory, or no arithmetic operators allowed"],
    template: `def single_number(nums):
    result = 0
    for n in nums:
        result ^= n                # pairs cancel out
    return result

def count_ones(n):
    count = 0
    while n:
        n &= n - 1                 # drops the lowest 1
        count += 1
    return count`,
    traps: ["Python numbers don't overflow: mask with 0xFFFFFFFF", "Leaving out brackets: comparisons and shifts have surprising order", "Negative numbers when shifting right"],
    cost: "O(1) memory, and time in the number of bits or items.",
  },
  "math-geometry": {
    idea: "Find the rule behind the numbers or positions, then apply it directly in place.",
    cues: ["Rotating, spiralling or marking a grid", "Digits, powers or repeated division", "A simulation with clear boundaries"],
    template: `def rotate(matrix):                # 90 degrees clockwise
    matrix.reverse()               # flip top to bottom
    for i in range(len(matrix)):
        for j in range(i + 1, len(matrix)):
            matrix[i][j], matrix[j][i] = matrix[j][i], matrix[i][j]`,
    traps: ["Overwriting values you still need", "Grids that aren't square, or have one row", "Not trying the rule on a 3 by 3 example first"],
    cost: "Usually O(rows × columns) time and O(1) memory.",
  },
  "advanced-graphs": {
    idea: "When connections have costs or an order, always expand the cheapest or readiest node next.",
    cues: ["Cheapest route where steps cost different amounts", "Connecting everything for the least total", "An order that respects many before-and-after rules"],
    template: `import heapq

def cheapest(graph, start):        # graph[a] = [(b, cost), ...]
    cost = {}
    heap = [(0, start)]
    while heap:
        total, node = heapq.heappop(heap)
        if node in cost:
            continue               # already reached for less
        cost[node] = total
        for nxt, step in graph[node]:
            if nxt not in cost:
                heapq.heappush(heap, (total + step, nxt))
    return cost`,
    traps: ["Using Dijkstra with negative costs: use Bellman-Ford", "Not skipping nodes already settled", "Missing a cycle when working out an order"],
    cost: "O(edges × log nodes) with a heap.",
  },
};
