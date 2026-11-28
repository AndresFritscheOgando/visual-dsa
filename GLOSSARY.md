# visual-dsa

A library of cinematic, interactive 3D visualizations of data structures and algorithms, for CS students and interview preppers.

## Language

### The catalog

**Algorithm**:
One catalog entry with its own page and player: an algorithm, a data structure shown through its operations (such as a BST's insert, search and delete), or a pattern shown on its example problem.
_Avoid_: Topic, entry, lesson

**Pattern**:
A general problem-solving technique, such as sliding window or two pointers, taught as an algorithm named after the technique and run on one example problem.
_Avoid_: Technique, trick, problem (the problem is only the example)

**Example problem**:
The one concrete problem a pattern is run on to show the technique, such as "longest substring without repeating characters" for sliding window.
_Avoid_: Exercise, challenge, question

**Family**:
A group of algorithms that solve the same kind of problem, used to browse the catalog: sorting, searching, pathfinding, graphs, trees, dynamic programming, lists, hashing, strings and patterns. A pattern always belongs to the patterns family, whatever its example problem is about. Graphs holds graph algorithms that don't find a path, such as spanning trees and orderings.
_Avoid_: Category, group, type

**Stage**:
The kind of 3D scene an algorithm is shown on, such as an array of bars, a grid, a graph or a tree. Many algorithms share one stage.
_Avoid_: View, scene, canvas, preview

**Element**:
One drawn item on a stage that stands for a piece of the data: a bar, a grid cell, a graph or tree node, or an edge.
_Avoid_: Box, block, item

### Running an algorithm

**Player**:
An algorithm's interactive viewer: its stage, timeline controls, captions and code.
_Avoid_: Visualizer, preview, viewer

**Trace**:
The complete recorded run of one algorithm on one input, as an ordered tree of steps grouped into chapters.
_Avoid_: Recording, log, history

**Step**:
One moment in a trace, carrying a snapshot of the data, a caption and the line of code being run.
_Avoid_: Frame, tick (a tick is a unit of the race clock)

**Chapter**:
A named phase of a trace, such as one partition or one pass, that the viewer can jump between.
_Avoid_: Section, stage, phase

**Timeline**:
The scrubbable position through a trace, forwards or backwards.
_Avoid_: Scrubber, progress bar

### Racing algorithms

**Race**:
Two to four algorithms run on the same input against a shared race clock, where the one that needs the fewest operations finishes first.
_Avoid_: Compare, comparison, benchmark (a "compare" is an operation)

**Racer**:
One algorithm taking part in a race.
_Avoid_: Lane, contestant

**Race clock**:
The shared counter that moves forward one tick for every operation any racer performs.
_Avoid_: Timer, stopwatch (it counts operations, not time)

**Operation**:
One counted unit of work: a compare, swap, write or visit. Each costs one tick on the race clock.
_Avoid_: Step, move
