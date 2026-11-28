import type {
  AnyTrace,
  ArraySnapshot,
  ArrayStatic,
  BucketSnapshot,
  BucketStatic,
  GraphSnapshot,
  GraphStatic,
  GridSnapshot,
  GridStatic,
  LinkedSnapshot,
  LinkedStatic,
  StringSnapshot,
  StringStatic,
  TableSnapshot,
  TableStatic,
  Trace,
  TreeSnapshot,
  TreeStatic,
} from "../../engine/types";
import { ArrayStage } from "./stages/ArrayStage";
import { BucketStage } from "./stages/BucketStage";
import { GraphStage } from "./stages/GraphStage";
import { GridStage } from "./stages/GridStage";
import { LinkedStage } from "./stages/LinkedStage";
import { StringStage } from "./stages/StringStage";
import { TableStage } from "./stages/TableStage";
import { TreeStage } from "./stages/TreeStage";

export function StageSwitch({ trace }: { trace: AnyTrace }) {
  switch (trace.stage) {
    case "array":
      return (
        <ArrayStage key={trace.steps.length} trace={trace as Trace<ArraySnapshot, ArrayStatic>} />
      );
    case "grid":
      return <GridStage trace={trace as Trace<GridSnapshot, GridStatic>} />;
    case "graph":
      return <GraphStage trace={trace as Trace<GraphSnapshot, GraphStatic>} />;
    case "tree":
      return <TreeStage trace={trace as Trace<TreeSnapshot, TreeStatic>} />;
    case "table":
      return (
        <TableStage key={trace.steps.length} trace={trace as Trace<TableSnapshot, TableStatic>} />
      );
    case "linked":
      return (
        <LinkedStage
          key={trace.steps.length}
          trace={trace as Trace<LinkedSnapshot, LinkedStatic>}
        />
      );
    case "bucket":
      return (
        <BucketStage
          key={trace.steps.length}
          trace={trace as Trace<BucketSnapshot, BucketStatic>}
        />
      );
    case "string":
      return (
        <StringStage
          key={trace.steps.length}
          trace={trace as Trace<StringSnapshot, StringStatic>}
        />
      );
  }
}
