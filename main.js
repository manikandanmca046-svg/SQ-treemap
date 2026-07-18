const HEADER_HEIGHT = 26;
const MIN_HEADER_AREA = 40;
const PADDING = 2;

let ctx;
let canvasWidth;
let canvasHeight;

function createRecursiveTreemapEngine(canvas) {
    ctx = canvas.getContext("2d");
    canvasWidth = canvas.width;
    canvasHeight = canvas.height;
    ctx.textBaseline = "middle";
}

function calculateTreeValues(node) {
    if (!node.children || node.children.length === 0) {
        return node.value || 0;
    }

    let total = 0;

    for (let child of node.children) {
        total += calculateTreeValues(child);
    }

    node.value = total;
    return total;
}

function getWorstRatio(row, rect) {

    if (row.length === 0) {
        return Infinity;
    }

    let side = rect.w >= rect.h ? rect.h : rect.w;

    let sum = 0;

    for (let item of row) {
        sum += item._area;
    }

    if (sum <= 0 || side <= 0) {
        return Infinity;
    }

    let max = -Infinity;
    let min = Infinity;

    for (let item of row) {

        if (item._area > max) {
            max = item._area;
        }

        if (item._area < min) {
            min = item._area;
        }
    }

    let sideSquare = side * side;
    let sumSquare = sum * sum;

    return Math.max(
        (sideSquare * max) / sumSquare,
        sumSquare / (sideSquare * min)
    );
}

function positionElements(row, rect) {

    let sum = 0;

    for (let item of row) {
        sum += item._area;
    }

    if (sum <= 0) {
        return;
    }

    if (rect.w >= rect.h) {

        let columnWidth = sum / rect.h;
        let y = rect.y;

        for (let item of row) {

            let h = item._area / columnWidth;

            item._layout = {
                x: rect.x,
                y: y,
                w: columnWidth,
                h: h
            };

            y += h;
        }

    } else {

        let rowHeight = sum / rect.w;
        let x = rect.x;

        for (let item of row) {

            let w = item._area / rowHeight;

            item._layout = {
                x: x,
                y: rect.y,
                w: w,
                h: rowHeight
            };

            x += w;
        }
    }
}

function cutRectSpace(row, rect) {

    let sum = 0;

    for (let item of row) {
        sum += item._area;
    }

    if (rect.w >= rect.h) {

        let columnWidth = sum / rect.h;

        return {
            x: rect.x + columnWidth,
            y: rect.y,
            w: rect.w - columnWidth,
            h: rect.h
        };

    } else {

        let rowHeight = sum / rect.w;

        return {
            x: rect.x,
            y: rect.y + rowHeight,
            w: rect.w,
            h: rect.h - rowHeight
        };
    }
}

function computeSquarifiedLayout(nodes, x, y, w, h) {

    let items = nodes
        .filter(item => (item.value || 0) > 0)
        .sort((a, b) => b.value - a.value);

    if (items.length === 0) {
        return;
    }

    let totalValue = 0;

    for (let item of items) {
        totalValue += item.value;
    }

    let totalArea = w * h;

    let scale = totalArea / totalValue;

    for (let item of items) {
        item._area = item.value * scale;
    }

    let rect = {
        x: x,
        y: y,
        w: w,
        h: h
    };

    let row = [];
    let i = 0;

    while (i < items.length) {

        let candidate = items[i];

        let newRow = row.concat(candidate);

        if (
            row.length === 0 ||
            getWorstRatio(newRow, rect) <= getWorstRatio(row, rect)
        ) {

            row = newRow;
            i++;

        } else {

            positionElements(row, rect);

            rect = cutRectSpace(row, rect);

            row = [];
        }
    }

    if (row.length > 0) {
        positionElements(row, rect);
    }
}
function drawWrappedText(text, cx, cy, maxWidth, lineHeight, maxLines = 3) {

    let words = String(text).split(" ");
    let lines = [];
    let current = "";

    for (let word of words) {

        let test = current ? current + " " + word : word;

        if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current);
            current = word;
        } else {
            current = test;
        }
    }

    if (current) {
        lines.push(current);
    }

    let output = lines.slice(0, maxLines);

    if (lines.length > maxLines) {
        output[maxLines - 1] =
            output[maxLines - 1].replace(/\s*\S*$/, "") + "...";
    }

    let startY = cy - ((output.length - 1) * lineHeight) / 2;

    output.forEach((line, index) => {
        ctx.fillText(line, cx, startY + index * lineHeight);
    });

    return output.length;
}

function renderNode(node, x, y, w, h, depth) {

    if (w <= 0 || h <= 0) {
        return;
    }

    let hasChildren = node.children && node.children.length > 0;

    if (hasChildren) {

        let showHeader =
            (w * h) > MIN_HEADER_AREA * 6 &&
            h > HEADER_HEIGHT + 10;

        let bodyY = y;
        let bodyH = h;

        if (showHeader) {

            ctx.fillStyle = node.color || "#334155";
            ctx.fillRect(x, y, w, HEADER_HEIGHT);

            ctx.strokeStyle = "rgba(255,255,255,0.12)";
            ctx.strokeRect(x + 0.5, y + 0.5, w - 1, HEADER_HEIGHT - 1);

            ctx.save();

            ctx.beginPath();
            ctx.rect(x + 4, y, w - 8, HEADER_HEIGHT);
            ctx.clip();

            ctx.fillStyle = "#ffffff";
            ctx.font = `700 ${depth===0 ? 13 : 12}px Arial`;
            ctx.textAlign = "left";

            ctx.fillText(
                node.name.toUpperCase(),
                x + 8,
                y + HEADER_HEIGHT / 2
            );

            ctx.restore();

            bodyY = y + HEADER_HEIGHT;
            bodyH = h - HEADER_HEIGHT;

        } else {

            ctx.fillStyle = node.color || "#334155";
            ctx.fillRect(x, y, w, h);

        }

        computeSquarifiedLayout(
            node.children,
            x + PADDING,
            bodyY + PADDING,
            Math.max(w - PADDING * 2, 0),
            Math.max(bodyH - PADDING * 2, 0)
        );

        for (let child of node.children) {

            if (!child._layout) continue;

            renderNode(
                child,
                child._layout.x,
                child._layout.y,
                child._layout.w,
                child._layout.h,
                depth + 1
            );
        }

    } else {

        ctx.fillStyle = node.color || "#94a3b8";
        ctx.fillRect(x, y, w, h);

        ctx.strokeStyle = "rgba(9,13,22,0.5)";
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

        if (w > 30 && h > 20) {

            ctx.save();

            ctx.beginPath();
            ctx.rect(x + 4, y + 4, w - 8, h - 8);
            ctx.clip();

            ctx.textAlign = "center";

            ctx.fillStyle =
                isColorDark(node.color) ? "#ffffff" : "#111827";

            let nameSize = Math.max(10, Math.min(13, w / 14));
            let valueSize = Math.max(11, Math.min(15, w / 12));

            let cy = y + h / 2;

            if (h > 46) {

                ctx.font = `600 ${nameSize}px Arial`;

                let lines = drawWrappedText(
                    node.name,
                    x + w / 2,
                    y + h / 2 - valueSize,
                    w - 12,
                    nameSize + 4,
                    2
                );

                cy =
                    y +
                    h / 2 -
                    valueSize +
                    lines * (nameSize + 4) / 2 +
                    valueSize +
                    6;
            }

            ctx.font = `700 ${valueSize}px Arial`;

            ctx.fillText(
                "$" + Math.round(node.value).toLocaleString(),
                x + w / 2,
                cy
            );

            ctx.restore();
        }
    }
}

function isColorDark(color) {

    if (!color) {
        return true;
    }

    color = color.replace("#", "");

    let r = parseInt(color.substring(0,2),16);
    let g = parseInt(color.substring(2,4),16);
    let b = parseInt(color.substring(4,6),16);

    let brightness =
        (0.299*r + 0.587*g + 0.114*b)/255;

    return brightness < 0.6;
}

function layout(rootData) {

    calculateTreeValues(rootData);

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0,0,canvasWidth,canvasHeight);

    ctx.fillStyle = "#161d2e";
    ctx.fillRect(0,0,canvasWidth,HEADER_HEIGHT+6);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 14px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        rootData.name.toUpperCase(),
        canvasWidth/2,
        (HEADER_HEIGHT+6)/2
    );

    let top = HEADER_HEIGHT + 6 + PADDING;

    computeSquarifiedLayout(
        rootData.children,
        PADDING,
        top,
        canvasWidth - PADDING * 2,
        canvasHeight - top - PADDING
    );

    for (let child of rootData.children) {

        if (!child._layout) continue;

        renderNode(
            child,
            child._layout.x,
            child._layout.y,
            child._layout.w,
            child._layout.h,
            0
        );
    }
}
document.addEventListener("DOMContentLoaded", () => {

    const canvas = document.getElementById("treemapCanvas");

    createRecursiveTreemapEngine(canvas);

    fetch("data.json")
        .then(response => response.json())
        .then(data => {
            layout(data);
        })
        .catch(error => {
            console.log(error);
        });

});