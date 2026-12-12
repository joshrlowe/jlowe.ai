import Image from "next/image";
import { useState } from "react";
import type { Preview } from "@/lib/stellarProjects";
import styles from "./Interior.module.css";

function Comparison({ title, values }: { title: string; values: [string, number][] }) {
  return (
    <>
      <text x="46" y="64" fontSize="16">
        {title}
      </text>
      {values.map(([name, value], index) => (
        <g key={name} transform={"translate(46 " + (115 + index * 70) + ")"}>
          <text fontSize="14">{name}</text>
          <text fontSize="16" x="440" textAnchor="end">
            {value}%
          </text>
          <rect y="15" rx="5" width="440" height="10" fill="#ffffff17" />
          <rect
            y="15"
            rx="5"
            width={4.4 * value}
            height="10"
            fill={index === 0 ? "#ccd5e0" : "currentColor"}
          />
        </g>
      ))}
    </>
  );
}

function Illustration({ slug }: { slug: string }) {
  switch (slug) {
    case "nutrillava":
      return (
        <Comparison
          title="Recipe success rate"
          values={[
            ["LLaVA 1.5", 32.5],
            ["LLaVA 1.6", 77.5],
          ]}
        />
      );
    case "mia-mitigation-in-fed-learning":
      return (
        <Comparison
          title="Membership inference accuracy"
          values={[
            ["Baseline", 70.64],
            ["Local differential privacy", 84.33],
          ]}
        />
      );
    case "cross-model-apr-benchmark":
      return (
        <g transform="translate(38 58)" fontSize="19">
          <text fill="currentColor">def maximum(a, b):</text>
          <rect y="35" x="-10" width="460" height="42" fill="#fe906619" />
          <rect y="84" x="-10" width="460" height="42" fill="#85f8b418" />
          <text y="63" fill="#ff967d">
            − return a if a &lt; b else b
          </text>
          <text y="112" fill="#96e9b5">
            + return a if a &gt; b else b
          </text>
          <text y="164" fontSize="16">
            assert maximum(2, 7) == 7
          </text>
        </g>
      );
    case "barstool-scheduler":
      return (
        <>
          {[110, 270, 430].map((x, i) => (
            <g key={x} transform={"translate(" + x + " 135)"}>
              <rect
                x="-36"
                y="-36"
                width="72"
                height="72"
                rx="8"
                fill="none"
                stroke="currentColor"
              />
              <text textAnchor="middle" y="6" fontSize="18">
                0{i + 1}
              </text>
              {[0, 1, 2, 3].map((a) => (
                <g key={a} transform={"rotate(" + a * 90 + ")"}>
                  {[-18, 18].map((dx) => (
                    <circle
                      key={dx}
                      cx={dx}
                      cy="54"
                      r="9"
                      fill={a <= i ? "currentColor" : "#ffffff24"}
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
        </>
      );
    case "c-shell":
      return (
        <g transform="translate(55 65)" fontSize="19">
          <text fill="currentColor">$ echo $HOME</text>
          <text y="38">/home/josh</text>
          <text fill="currentColor" y="85">
            $ ls | sort | head -n 2
          </text>
          <text y="125">Makefile</text>
          <text y="155">src</text>
        </g>
      );
    case "hacked-news":
      return (
        <g transform="translate(69 34)">
          <rect width="402" height="41" rx="5" fill="currentColor" />
          <text x="15" y="27" fontSize="17" fill="#171318">
            Hacked News
          </text>
          {[270, 330, 190, 230].map((width, i) => (
            <g key={width} transform={"translate(8 " + (65 + i * 39) + ")"}>
              <path fill="currentColor" d="M0 7 7 -4 14 7Z" />
              <rect x="35" width={width} height="7" rx="3" />
            </g>
          ))}
        </g>
      );
    default:
      return (
        <>
          {[38, 80, 119].map((r) => (
            <circle
              cx="270"
              cy="135"
              key={r}
              r={r}
              stroke="currentColor"
              opacity=".3"
              fill="none"
            />
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={"translate(270 135) rotate(" + i * 30 + ")"}>
              <path d="M0 0L0 80L60 103" fill="none" stroke="currentColor" opacity=".45" />
              <circle cy="80" r="5" fill="currentColor" />
              <circle cx="60" cy="103" r="6" />
            </g>
          ))}
          <circle cx="270" cy="135" r="13" fill="currentColor" />
        </>
      );
  }
}

export function ProjectPreview({ project, featured }: { project: Preview; featured?: boolean }) {
  const [failed, setFailed] = useState(false);
  const screenshot =
    project.image &&
    new URL(project.image).hostname.endsWith(".public.blob.vercel-storage.com") &&
    project.slug !== "cross-model-apr-benchmark";
  return (
    <div
      className={styles.art}
      data-featured={featured}
      data-slug={project.slug}
      aria-hidden="true"
    >
      {screenshot && !failed ? (
        <Image
          alt=""
          fill
          sizes="(max-width: 760px) 90vw, 640px"
          src={project.image!}
          onError={() => setFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 540 270" fill="white">
          <Illustration slug={project.slug} />
        </svg>
      )}
    </div>
  );
}
