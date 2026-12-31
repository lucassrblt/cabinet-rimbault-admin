"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

interface SortableListProps {
  ids: string[];
  /** Nom d'un élément, pour les lecteurs d'écran : « photo », « bien ». */
  itemName: string;
  layout: "grid" | "list";
  disabled?: boolean;
  onReorder: (ids: string[]) => void;
  children: ReactNode;
}

/**
 * Liste que l'on réordonne à la souris, au doigt ou au clavier. Seule la
 * poignée déplace : le reste de l'élément laisse défiler la page au doigt.
 */
export function SortableList({
  ids,
  itemName,
  layout,
  disabled,
  onReorder,
  children,
}: SortableListProps) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 100, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const place = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Vous déplacez : ${itemName} ${place(active.id)} sur ${ids.length}.`,
    onDragOver: ({ over }) =>
      over ? `Place ${place(over.id)} sur ${ids.length}.` : undefined,
    onDragEnd: ({ over }) =>
      over ? `Posé à la place ${place(over.id)}.` : "Rien n'a changé.",
    onDragCancel: () => "Déplacement annulé.",
  };

  return (
    <DndContext
      id={`tri-${itemName}`}
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Appuyez sur Espace, déplacez avec les flèches, puis Espace pour poser. Échap annule.",
        },
      }}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        onReorder(arrayMove(ids, place(active.id) - 1, place(over.id) - 1));
      }}
    >
      <SortableContext
        items={ids}
        disabled={disabled}
        strategy={
          layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy
        }
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** Un élément de la liste. `children` reçoit la poignée à placer. */
export function SortableItem({
  id,
  handleLabel,
  className,
  children,
}: {
  id: string;
  handleLabel: string;
  className?: string;
  children: (handle: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(className, isDragging && "relative z-10 opacity-90 shadow-lg")}
    >
      {children(
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={handleLabel}
          aria-roledescription="élément à déplacer"
          title="Glisser pour déplacer"
          className="flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        >
          <GripVertical className="h-5 w-5" />
        </button>,
      )}
    </div>
  );
}
