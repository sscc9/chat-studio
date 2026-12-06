/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface IconProps extends React.SVGProps<SVGSVGElement> {
    width?: number | string;
    height?: number | string;
    size?: number | string;
    strokeWidth?: number;
}

export const PlusIcon = ({ width = 16, size, strokeWidth = 1.75, ...props }: IconProps) => (
    <Plus size={size ?? width} strokeWidth={strokeWidth} {...props} />
);

export const TrashIcon = ({ width = 16, size, strokeWidth = 1.75, ...props }: IconProps) => (
    <Trash2 size={size ?? width} strokeWidth={strokeWidth} {...props} />
);
