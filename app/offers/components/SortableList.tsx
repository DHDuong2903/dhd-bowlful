import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDndContext,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { DefaultThumbnail } from "./DefaultThumbnail";

export type SortableProduct = {
  id: string;
  title: string;
  image?: string | null;
  imageAlt?: string;
  variantCount?: number;
  variantTotal?: number;
};

const ROW_TRANSITION = {
  duration: 200,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
};

const lockToVerticalAxis: Modifier = ({ transform }) => ({
  ...transform,
  x: 0,
});
const MODIFIERS = [lockToVerticalAxis];

// Moves each displaced row into its neighbour's slot, so the fixed backup
// divider between product rows keeps its place while dragging.
const rowSortingStrategy: SortingStrategy = ({
  rects,
  activeIndex,
  overIndex,
  index,
}) => {
  const current = rects[index];
  if (!current) return null;
  let y = 0;
  if (index === activeIndex) {
    const target = rects[overIndex];
    if (!target) return null;
    y = target.top - current.top;
  } else if (index > activeIndex && index <= overIndex) {
    const previous = rects[index - 1];
    if (previous) y = previous.top - current.top;
  } else if (index < activeIndex && index >= overIndex) {
    const next = rects[index + 1];
    if (next) y = next.bottom - current.bottom;
  }
  return { x: 0, y, scaleX: 1, scaleY: 1 };
};

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function shadowBox(host: Element) {
  const inner = host.shadowRoot?.firstElementChild;
  return inner instanceof HTMLElement ? inner : null;
}

// Polaris renders s-table-row as display: contents. In the grid layout the
// inner row is display: contents too, so the row moves through its cells.
function rowBoxes(host: HTMLElement): HTMLElement[] {
  const row = shadowBox(host);
  if (row && getComputedStyle(row).display !== "contents") return [row];
  return Array.from(host.children)
    .filter((child) => child.localName === "s-table-cell")
    .map(shadowBox)
    .filter((box): box is HTMLElement => box !== null);
}

function measureRow(host: HTMLElement) {
  const boxes = rowBoxes(host).filter((box) => box.getClientRects().length);
  if (boxes.length === 0) return host.getBoundingClientRect();
  const rects = boxes.map((box) => box.getBoundingClientRect());
  const transform = getComputedStyle(boxes[0]).transform;
  const shift = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.right));
  const top = Math.min(...rects.map((rect) => rect.top)) - shift;
  const bottom = Math.max(...rects.map((rect) => rect.bottom)) - shift;
  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

const ROW_MEASURING = {
  draggable: { measure: measureRow },
  droppable: { measure: measureRow },
};

function liftBox(box: HTMLElement, index: number, count: number) {
  const style = box.style;
  style.position = "relative";
  style.zIndex = "2";
  style.cursor = "grabbing";
  style.boxShadow = "0 6px 14px rgba(0, 0, 0, 0.14)";
  // Trim the shadow where cells meet so the row reads as one piece.
  const start = index === 0 ? "-20px" : "0";
  const end = index === count - 1 ? "-20px" : "0";
  style.clipPath = `inset(-20px ${end} -20px ${start})`;
}

function releaseBox(box: HTMLElement) {
  const style = box.style;
  style.cursor = "";
  style.boxShadow = "";
  style.clipPath = "";
}

function settleBox(box: HTMLElement) {
  box.style.position = "";
  box.style.zIndex = "";
}

function useSortableRow(id: string, disabled = false) {
  const reducedMotion = usePrefersReducedMotion();
  const sortable = useSortable({
    id,
    disabled,
    transition: reducedMotion ? null : ROW_TRANSITION,
    animateLayoutChanges: () => false,
  });
  const { setNodeRef, transform, transition, isDragging, index, items } =
    sortable;
  const { droppableRects } = useDndContext();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const drag = useRef<{ slots: number[]; offset: number } | null>(null);
  const settling = useRef<Animation[]>([]);

  const ref = useCallback(
    (node: HTMLElement | null) => {
      setNodeRef(node);
      setHost(node);
    },
    [setNodeRef],
  );

  // The keyboard sensor scrolls the host into view on start, and a
  // display: contents host always reports an empty rect.
  useLayoutEffect(() => {
    if (!host || disabled) return;
    host.scrollIntoView = (options) => {
      const box = rowBoxes(host)[0];
      if (!box) return;
      const { top, bottom } = box.getBoundingClientRect();
      if (bottom <= 0 || top >= window.innerHeight) box.scrollIntoView(options);
    };
    return () => {
      Reflect.deleteProperty(host, "scrollIntoView");
    };
  }, [host, disabled]);

  useLayoutEffect(() => {
    if (!host || disabled) return;
    const boxes = rowBoxes(host);
    for (const box of boxes) box.style.transition = transition ?? "";

    if (isDragging) {
      for (const animation of settling.current) animation.cancel();
      settling.current = [];
      const origin = droppableRects.get(id)?.top ?? 0;
      const slots = items.map(
        (item) => (droppableRects.get(item)?.top ?? origin) - origin,
      );
      const offset = Math.min(
        Math.max(transform?.y ?? 0, slots[0] ?? 0),
        slots[slots.length - 1] ?? 0,
      );
      boxes.forEach((box, position) => {
        box.style.transform = `translate3d(0, ${offset}px, 0)`;
        liftBox(box, position, boxes.length);
      });
      drag.current = { slots, offset };
      return;
    }

    const shift = CSS.Translate.toString(transform) ?? "";
    for (const box of boxes) box.style.transform = shift;
    if (!drag.current) return;

    // Polaris settles table layout after React commits, so the landing slot
    // comes from the positions captured when the drag started.
    const { slots, offset } = drag.current;
    drag.current = null;
    const distance = offset - (slots[index] ?? 0);
    boxes.forEach(releaseBox);
    const reset = () => {
      boxes.forEach(settleBox);
      settling.current = [];
    };
    if (reducedMotion || Math.abs(distance) < 1 || boxes.length === 0) {
      reset();
      return;
    }
    settling.current = boxes.map((box) =>
      box.animate(
        [
          { transform: `translate3d(0, ${distance}px, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        ROW_TRANSITION,
      ),
    );
    settling.current[0].onfinish = reset;
  }, [
    host,
    id,
    disabled,
    transform,
    transition,
    isDragging,
    index,
    items,
    droppableRects,
    reducedMotion,
  ]);
  return { ...sortable, ref };
}

function SortableRows({
  ids,
  onReorder,
  children,
}: {
  ids: string[];
  onReorder: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const [dragging, setDragging] = useState(false);
  const [liveRegion, setLiveRegion] = useState<HTMLElement>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => setLiveRegion(document.body), []);

  useEffect(() => {
    if (!dragging) return;
    const body = document.body.style;
    const previous = { cursor: body.cursor, userSelect: body.userSelect };
    body.cursor = "grabbing";
    body.userSelect = "none";
    return () => {
      body.cursor = previous.cursor;
      body.userSelect = previous.userSelect;
    };
  }, [dragging]);

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(false);
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(from, to);
  }

  return (
    <DndContext
      sensors={sensors}
      modifiers={MODIFIERS}
      measuring={ROW_MEASURING}
      collisionDetection={closestCenter}
      accessibility={{ container: liveRegion }}
      onDragStart={() => setDragging(true)}
      onDragCancel={() => setDragging(false)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={rowSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

function DragHandle({
  label,
  row,
}: {
  label: string;
  row: ReturnType<typeof useSortableRow>;
}) {
  return (
    <span
      ref={row.setActivatorNodeRef}
      {...row.attributes}
      {...row.listeners}
      aria-label={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 4,
        margin: -4,
        borderRadius: 6,
        cursor: row.isDragging ? "grabbing" : "grab",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      <s-icon type="drag-handle" />
    </span>
  );
}

export function ClosedTable({ children }: { children: ReactNode }) {
  return (
    <s-box
      border="base"
      borderColor="base"
      borderRadius="base"
      overflow="hidden"
      background="base"
    >
      {children}
    </s-box>
  );
}

export function SortableProductTable({
  items,
  onChange,
  limit,
  onRemove,
  reorderable = true,
}: {
  items: SortableProduct[];
  onChange: (items: SortableProduct[]) => void;
  limit?: number;
  onRemove?: (id: string) => void;
  reorderable?: boolean;
}) {
  const sortable = items.slice(0, 50);
  const rest = items.slice(50);

  return (
    <s-stack direction="block" gap="small-200">
      <div style={{ maxHeight: 280, overflow: "auto", scrollbarWidth: "thin" }}>
        <SortableRows
          ids={sortable.map((item) => item.id)}
          onReorder={(from, to) =>
            onChange([...arrayMove(sortable, from, to), ...rest])
          }
        >
          <ClosedTable>
            <s-table variant="auto">
              <s-table-header-row>
                {reorderable ? (
                  <s-table-header listSlot="kicker"> </s-table-header>
                ) : null}
                <s-table-header listSlot="inline">Image</s-table-header>
                <s-table-header listSlot="primary">Title</s-table-header>
                {onRemove ? (
                  <s-table-header listSlot="secondary"> </s-table-header>
                ) : null}
              </s-table-header-row>
              <s-table-body>
                {sortable.map((item, index) => (
                  <SortableProductRow
                    key={item.id}
                    item={item}
                    showDivider={limit != null && index === limit}
                    limit={limit}
                    onRemove={onRemove}
                    reorderable={reorderable}
                  />
                ))}
              </s-table-body>
            </s-table>
          </ClosedTable>
        </SortableRows>
      </div>
      {items.length > 50 ? (
        <s-text color="subdued">
          Showing the first 50. Others follow automatically.
        </s-text>
      ) : null}
    </s-stack>
  );
}

function SortableProductRow({
  item,
  showDivider,
  limit,
  onRemove,
  reorderable,
}: {
  item: SortableProduct;
  showDivider: boolean;
  limit?: number;
  onRemove?: (id: string) => void;
  reorderable: boolean;
}) {
  const row = useSortableRow(item.id, !reorderable);

  return (
    <>
      {showDivider ? (
        <s-table-row>
          {reorderable ? <s-table-cell /> : null}
          <s-table-cell />
          <s-table-cell>
            <s-text color="subdued">
              Customers see the first {limit}. The rest are backups.
            </s-text>
          </s-table-cell>
          {onRemove ? <s-table-cell /> : null}
        </s-table-row>
      ) : null}
      <s-table-row ref={row.ref}>
        {reorderable ? (
          <s-table-cell>
            <DragHandle label={`Reorder ${item.title}`} row={row} />
          </s-table-cell>
        ) : null}
        <s-table-cell>
          {item.image ? (
            <s-thumbnail
              src={item.image}
              alt={item.imageAlt || item.title}
              size="small"
            />
          ) : (
            <DefaultThumbnail />
          )}
        </s-table-cell>
        <s-table-cell>
          <s-stack direction="block" gap="none">
            <s-text>{item.title}</s-text>
            <s-text color="subdued">
              {item.variantCount ?? 0}/
              {item.variantTotal ?? item.variantCount ?? 0} variant
            </s-text>
          </s-stack>
        </s-table-cell>
        {onRemove ? (
          <s-table-cell>
            <s-button
              icon="delete"
              tone="critical"
              variant="tertiary"
              accessibilityLabel={`Remove ${item.title}`}
              onClick={() => onRemove(item.id)}
            />
          </s-table-cell>
        ) : null}
      </s-table-row>
    </>
  );
}

export function SortableTableRows<T extends { id: string; name?: string }>({
  items,
  onChange,
  renderCells,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  renderCells: (item: T) => ReactNode;
}) {
  return (
    <SortableRows
      ids={items.map((item) => item.id)}
      onReorder={(from, to) => onChange(arrayMove(items, from, to))}
    >
      {items.map((item) => (
        <SortableTableRow key={item.id} id={item.id} name={item.name}>
          {renderCells(item)}
        </SortableTableRow>
      ))}
    </SortableRows>
  );
}

function SortableTableRow({
  id,
  name,
  children,
}: {
  id: string;
  name?: string;
  children: ReactNode;
}) {
  const row = useSortableRow(id);

  return (
    <s-table-row ref={row.ref}>
      <s-table-cell>
        <DragHandle label={name ? `Reorder ${name}` : "Reorder"} row={row} />
      </s-table-cell>
      {children}
    </s-table-row>
  );
}
