'use client';
import * as React from 'react';
import { createEventCard } from '@looga/event-ui';
const { EventCardSkeletonView } = createEventCard(React);
export function EventCardSkeleton() { return <EventCardSkeletonView/>; }
