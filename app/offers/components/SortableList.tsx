import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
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

function LiftedRow({
  children,
  width,
}: {
  children: ReactNode;
  width?: number;
}) {
  return (
    <>
      <style>{`
        @keyframes bf-row-lift {
          from { transform: scale(1) translateY(0); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08); }
          to { transform: scale(1.03) translateY(-4px); box-shadow: 0 16px 32px rgba(0, 0, 0, 0.2); }
        }
      `}</style>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          width: width ? `${width}px` : undefined,
          minWidth: 240,
          boxSizing: "border-box",
          padding: "10px 12px",
          background: "#fff",
          border: "1px solid #e3e3e3",
          borderRadius: 8,
          cursor: "grabbing",
          pointerEvents: "none",
          animation: "bf-row-lift 160ms ease-out forwards",
        }}
      >
        {children}
      </div>
    </>
  );
}

function useRowMotion(
  transform: Parameters<typeof CSS.Transform.toString>[0],
  transition: string | undefined,
  isDragging: boolean,
) {
  const nodeRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    node.style.transform = CSS.Transform.toString(transform) ?? "";
    node.style.transition = transition ?? "transform 180ms ease";
    node.style.opacity = isDragging ? "0.35" : "1";
    node.style.position = "relative";
    node.style.zIndex = isDragging ? "2" : "";
  }, [transform, transition, isDragging]);

  return nodeRef;
}

function DragHandle({
  label,
  attributes,
  listeners,
}: {
  label: string;
  attributes: ReturnType<typeof useSortable>["attributes"];
  listeners: ReturnType<typeof useSortable>["listeners"];
}) {
  return (
    <span
      {...attributes}
      {...listeners}
      aria-label={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        cursor: "grab",
        touchAction: "none",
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
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overlayWidth, setOverlayWidth] = useState<number>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const activeItem = reorderable
    ? sortable.find((item) => item.id === activeId) ?? null
    : null;

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
    setOverlayWidth(event.active.rect.current.initial?.width);
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = sortable.findIndex((item) => item.id === active.id);
    const to = sortable.findIndex((item) => item.id === over.id);
    if (from < 0 || to < 0) return;
    onChange([...arrayMove(sortable, from, to), ...rest]);
  }

  return (
    <s-stack direction="block" gap="small-200">
      <div style={{ maxHeight: 280, overflow: "auto", scrollbarWidth: "thin" }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onDragStart}
          onDragCancel={() => setActiveId(null)}
          onDragEnd={onDragEnd}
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
                <SortableContext
                  items={sortable.map((item) => item.id)}
                  strategy={verticalListSortingStrategy}
                >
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
                </SortableContext>
              </s-table-body>
            </s-table>
          </ClosedTable>
          <DragOverlay
            dropAnimation={{
              duration: 220,
              easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
            }}
          >
            {activeItem ? (
              <LiftedRow width={overlayWidth}>
                <s-icon type="drag-handle" />
                {activeItem.image ? (
                  <s-thumbnail
                    src={activeItem.image}
                    alt={activeItem.imageAlt || activeItem.title}
                    size="small"
                  />
                ) : (
                  <DefaultThumbnail />
                )}
                <s-stack direction="block" gap="none">
                  <s-text type="strong">{activeItem.title}</s-text>
                  <s-text color="subdued">
                    {activeItem.variantCount ?? 0}/
                    {activeItem.variantTotal ?? activeItem.variantCount ?? 0} variant
                  </s-text>
                </s-stack>
                {onRemove ? <s-icon type="delete" /> : null}
              </LiftedRow>
            ) : null}
          </DragOverlay>
        </DndContext>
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled: !reorderable });
  const nodeRef = useRowMotion(transform, transition, isDragging);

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
      <s-table-row
        ref={(node) => {
          setNodeRef(node);
          nodeRef.current = node;
        }}
      >
        {reorderable ? (
          <s-table-cell>
            <DragHandle
              label={`Reorder ${item.title}`}
              attributes={attributes}
              listeners={listeners}
            />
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
              {item.variantCount ?? 0}/{item.variantTotal ?? item.variantCount ?? 0}{" "}
              variant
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
  overlayLabel,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  renderCells: (item: T) => ReactNode;
  overlayLabel: (item: T) => string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overlayWidth, setOverlayWidth] = useState<number>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const activeItem = items.find((item) => item.id === activeId) ?? null;

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
    setOverlayWidth(event.active.rect.current.initial?.width);
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    if (from < 0 || to < 0) return;
    onChange(arrayMove(items, from, to));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={onDragEnd}
    >
      <SortableContext
        items={items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        {items.map((item) => (
          <SortableTableRow key={item.id} id={item.id}>
            {renderCells(item)}
          </SortableTableRow>
        ))}
      </SortableContext>
      <DragOverlay
        dropAnimation={{
          duration: 220,
          easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
        }}
      >
        {activeItem ? (
          <LiftedRow width={overlayWidth}>
            <s-icon type="drag-handle" />
            <s-text type="strong">{overlayLabel(activeItem)}</s-text>
          </LiftedRow>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function SortableTableRow({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const nodeRef = useRowMotion(transform, transition, isDragging);

  return (
    <s-table-row
      ref={(node) => {
        setNodeRef(node);
        nodeRef.current = node;
      }}
    >
      <s-table-cell>
        <DragHandle
          label="Reorder"
          attributes={attributes}
          listeners={listeners}
        />
      </s-table-cell>
      {children}
    </s-table-row>
  );
}
