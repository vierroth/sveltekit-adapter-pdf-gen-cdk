import { Construct } from "constructs";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import {
  Architecture,
  Code,
  IFunction,
  LayerVersion,
  Runtime,
} from "aws-cdk-lib/aws-lambda";
import { fileURLToPath } from "url";
import { Duration } from "aws-cdk-lib";
import { RetentionDays } from "aws-cdk-lib/aws-logs";
import { join } from "path";

export interface PdfServiceProps {
  timeout: Duration;
  logRetention: RetentionDays;
  reservedConcurrentExecutions: number;
}

export class PdfService extends Construct {
  public readonly function: IFunction;

  constructor(scope: Construct, id: string, props: PdfServiceProps) {
    super(scope, id);

    const basePath = fileURLToPath(new URL(".", import.meta.url));

    const puppeteerLayer = new LayerVersion(this, "PuppeteerLayer", {
      code: Code.fromAsset(join(basePath, "puppeteer-layer.zip")),
      compatibleArchitectures: [Architecture.X86_64],
    });

    this.function = new NodejsFunction(this, "Server", {
      ...props,
      architecture: Architecture.X86_64,
      runtime: Runtime.NODEJS_24_X,
      memorySize: 1770,
      entry: join(basePath, "handler/lambda.js"),
      layers: [puppeteerLayer],
      bundling: {
        minify: true,
        sourcesContent: false,
        loader: {
          ".node": "file",
        },
        target: "esnext",
        format: OutputFormat.ESM,
        mainFields: ["module", "main"],
        esbuildArgs: {
          "--conditions": "module",
        },
        banner:
          'import { createRequire } from "module"; global.require = createRequire(import.meta.url);',
        externalModules: ["@sparticuz/chromium", "puppeteer-core"],
        commandHooks: {
          beforeBundling() {
            return [];
          },
          beforeInstall() {
            return [];
          },
          afterBundling(_inputDir, outputDir) {
            return [
              `test -d "${join(basePath, "handler/client")}"`,
              `cp -R "${join(
                basePath,
                "handler/client",
              )}" "${outputDir}/client"`,
            ];
          },
        },
      },
    });
  }
}
