// ASP.NET Core Web API generator: layered, vertical slice, or clean architecture.
import { randomUUID } from "node:crypto";
import { toDotnetName } from "../../utils/naming.js";
import { CLAUDE_MODEL, NUGET } from "../../versions.js";

const SA_PASSWORD = "Apen_Str0ng!Passw0rd";

export const DOTNET_CONNECTION = {
  postgres: (db, host = "localhost") => `Host=${host};Port=5432;Database=${db};Username=postgres;Password=postgres`,
  sqlserver: (db, host = "localhost") => `Server=${host},1433;Database=${db};User Id=sa;Password=${SA_PASSWORD};TrustServerCertificate=True`,
  mongodb: (_db, host = "localhost") => `mongodb://${host}:27017`,
};
export { SA_PASSWORD };

// Data-access snippets per database. `r` is the receiver (DbContext, collection or store).
const DATA = {
  ef: {
    list: (r) => `await ${r}.Users.AsNoTracking().OrderByDescending(u => u.CreatedAt).ToListAsync(ct)`,
    byEmail: (r) => `await ${r}.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == email, ct)`,
    add: (r) => `${r}.Users.Add(user);\n        await ${r}.SaveChangesAsync(ct);`,
  },
  mongodb: {
    list: (r) => `await ${r}.Find(FilterDefinition<User>.Empty).SortByDescending(u => u.CreatedAt).ToListAsync(ct)`,
    byEmail: (r) => `await ${r}.Find(u => u.Email == email).FirstOrDefaultAsync(ct)`,
    add: (r) => `await ${r}.InsertOneAsync(user, cancellationToken: ct);`,
  },
  none: {
    list: (r) => `${r}.All()`,
    byEmail: (r) => `${r}.FindByEmail(email)`,
    add: (r) => `${r}.Add(user);`,
  },
};

export function generateDotnet(ctx) {
  const { project, prefix, be } = ctx;
  const N = toDotnetName(ctx.packageName);
  const major = ctx.dotnetMajor;
  const tfm = `net${major}.0`;
  const db = be.database;
  const ef = db === "postgres" || db === "sqlserver";
  const data = DATA[ef ? "ef" : db];
  const arch = be.architecture;
  const cs = (rel, code) => project.add(prefix + rel, code);
  const apiProject = `${N}.Api`;
  const apiDir = `src/${apiProject}`;
  const projects = [];

  const efPackage = db === "postgres" ? "Npgsql.EntityFrameworkCore.PostgreSQL" : "Microsoft.EntityFrameworkCore.SqlServer";
  const useDb = db === "postgres" ? "UseNpgsql" : "UseSqlServer";
  const dbPackages = ef ? [[efPackage, `${major}.*`]] : db === "mongodb" ? [["MongoDB.Driver", "3.*"]] : [];

  const csproj = ({ sdk = "Microsoft.NET.Sdk", packages = [], refs = [], frameworkRef = false }) => `
    <Project Sdk="${sdk}">

      <PropertyGroup>
        <TargetFramework>${tfm}</TargetFramework>
        <Nullable>enable</Nullable>
        <ImplicitUsings>enable</ImplicitUsings>
      </PropertyGroup>
    ${
      packages.length
        ? `
      <ItemGroup>
    ${packages.map(([name, v]) => `    <PackageReference Include="${name}" Version="${v}" />`).join("\n")}
      </ItemGroup>
    `
        : ""
    }${
      refs.length
        ? `
      <ItemGroup>
    ${refs.map((r) => `    <ProjectReference Include="..\\${r}\\${r}.csproj" />`).join("\n")}
      </ItemGroup>
    `
        : ""
    }${
      frameworkRef
        ? `
      <ItemGroup>
        <FrameworkReference Include="Microsoft.AspNetCore.App" />
      </ItemGroup>

      <ItemGroup>
        <Using Include="Microsoft.AspNetCore.Http" />
        <Using Include="Microsoft.Extensions.Configuration" />
        <Using Include="Microsoft.Extensions.DependencyInjection" />
        <Using Include="Microsoft.Extensions.Logging" />
      </ItemGroup>
    `
        : ""
    }
    </Project>
    `;

  // ── namespaces per architecture ─────────────────────────
  const ns =
    arch === "clean"
      ? {
          entity: `${N}.Domain.Entities`,
          repoContract: `${N}.Domain.Repositories`,
          dtos: `${N}.Application.Users`,
          service: `${N}.Application.Users`,
          errors: `${N}.Application.Common`,
          data: `${N}.Infrastructure.Persistence`,
          repo: `${N}.Infrastructure.Repositories`,
          controllers: `${apiProject}.Controllers`,
          middleware: `${apiProject}.Middleware`,
        }
      : arch === "layered"
        ? {
            entity: `${apiProject}.Models`,
            repoContract: `${apiProject}.Repositories`,
            dtos: `${apiProject}.DTOs`,
            service: `${apiProject}.Services`,
            errors: `${apiProject}.Exceptions`,
            data: `${apiProject}.Data`,
            repo: `${apiProject}.Repositories`,
            controllers: `${apiProject}.Controllers`,
            middleware: `${apiProject}.Middleware`,
          }
        : {
            entity: `${apiProject}.Features.Users`,
            dtos: `${apiProject}.Features.Users`,
            errors: `${apiProject}.Common.Errors`,
            data: `${apiProject}.Common.Data`,
            middleware: `${apiProject}.Common.Errors`,
          };

  const paths =
    arch === "clean"
      ? {
          entity: `src/${N}.Domain/Entities/User.cs`,
          repoContract: `src/${N}.Domain/Repositories/IUserRepository.cs`,
          errors: `src/${N}.Application/Common/AppException.cs`,
          dtos: `src/${N}.Application/Users/UserDtos.cs`,
          serviceContract: `src/${N}.Application/Users/IUserService.cs`,
          service: `src/${N}.Application/Users/UserService.cs`,
          data: `src/${N}.Infrastructure/Persistence`,
          repo: `src/${N}.Infrastructure/Repositories/UserRepository.cs`,
          controllers: `${apiDir}/Controllers/UsersController.cs`,
          middleware: `${apiDir}/Middleware/GlobalExceptionHandler.cs`,
        }
      : arch === "layered"
        ? {
            entity: `${apiDir}/Models/User.cs`,
            repoContract: `${apiDir}/Repositories/IUserRepository.cs`,
            errors: `${apiDir}/Exceptions/AppException.cs`,
            dtos: `${apiDir}/DTOs/UserDtos.cs`,
            serviceContract: `${apiDir}/Services/IUserService.cs`,
            service: `${apiDir}/Services/UserService.cs`,
            data: `${apiDir}/Data`,
            repo: `${apiDir}/Repositories/UserRepository.cs`,
            controllers: `${apiDir}/Controllers/UsersController.cs`,
            middleware: `${apiDir}/Middleware/GlobalExceptionHandler.cs`,
          }
        : {
            entity: `${apiDir}/Features/Users/User.cs`,
            dtos: `${apiDir}/Features/Users/UserDtos.cs`,
            errors: `${apiDir}/Common/Errors/AppException.cs`,
            data: `${apiDir}/Common/Data`,
            middleware: `${apiDir}/Common/Errors/GlobalExceptionHandler.cs`,
          };

  // ── entity ──────────────────────────────────────────────
  cs(
    paths.entity,
    `
    namespace ${ns.entity};

    public class User
    {
        public string Id { get; set; } = Guid.NewGuid().ToString();
        public required string Name { get; set; }
        public required string Email { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
    `
  );

  // ── errors ──────────────────────────────────────────────
  cs(
    paths.errors,
    `
    namespace ${ns.errors};

    /// <summary>An error that maps to an HTTP status code. Rendered by GlobalExceptionHandler.</summary>
    public class AppException(int statusCode, string message) : Exception(message)
    {
        public int StatusCode { get; } = statusCode;
    }
    `
  );

  cs(
    paths.middleware,
    `
    using Microsoft.AspNetCore.Diagnostics;
    ${ns.errors !== ns.middleware ? `using ${ns.errors};\n` : ""}
    namespace ${ns.middleware};

    /// <summary>Turns every unhandled exception into { "error": { "message": ... } }.</summary>
    public class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, IHostEnvironment env) : IExceptionHandler
    {
        public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
        {
            var (status, message) = exception switch
            {
                AppException app => (app.StatusCode, app.Message),
                _ => (StatusCodes.Status500InternalServerError, env.IsDevelopment() ? exception.Message : "Internal server error"),
            };
            if (status >= 500) logger.LogError(exception, "Unhandled exception");

            context.Response.StatusCode = status;
            await context.Response.WriteAsJsonAsync(new { error = new { message } }, ct);
            return true;
        }
    }
    `
  );

  // ── DTOs ────────────────────────────────────────────────
  cs(
    paths.dtos,
    `
    using System.ComponentModel.DataAnnotations;
    ${ns.entity !== ns.dtos ? `using ${ns.entity};\n` : ""}
    namespace ${ns.dtos};

    public record CreateUserRequest(
        [Required, MinLength(2)] string Name,
        [Required, EmailAddress] string Email);

    public record UserResponse(string Id, string Name, string Email, DateTime CreatedAt)
    {
        public static UserResponse From(User user) => new(user.Id, user.Name, user.Email, user.CreatedAt);
    }
    `
  );

  // ── persistence ─────────────────────────────────────────
  const dataUsings = [ns.entity !== ns.data && `using ${ns.entity};`].filter(Boolean).join("\n");
  if (ef) {
    cs(
      `${paths.data}/AppDbContext.cs`,
      `
      using Microsoft.EntityFrameworkCore;
      ${dataUsings}

      namespace ${ns.data};

      public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
      {
          public DbSet<User> Users => Set<User>();

          protected override void OnModelCreating(ModelBuilder modelBuilder)
          {
              modelBuilder.Entity<User>(user =>
              {
                  user.HasKey(u => u.Id);
                  user.Property(u => u.Name).HasMaxLength(200);
                  user.Property(u => u.Email).HasMaxLength(320);
                  user.HasIndex(u => u.Email).IsUnique();
              });
          }
      }
      `
    );
  } else if (db === "mongodb") {
    cs(
      `${paths.data}/MongoDbContext.cs`,
      `
      using MongoDB.Driver;
      ${dataUsings}

      namespace ${ns.data};

      /// <summary>Exposes MongoDB collections. "Id" is mapped to _id by the driver's conventions.</summary>
      public class MongoDbContext(IMongoClient client, IConfiguration configuration)
      {
          private readonly IMongoDatabase _database = client.GetDatabase(configuration["Database:Name"] ?? "${ctx.dbName}");

          public IMongoCollection<User> Users => _database.GetCollection<User>("users");
      }
      `
    );
  } else {
    cs(
      `${paths.data}/InMemoryUserStore.cs`,
      `
      using System.Collections.Concurrent;
      ${dataUsings}

      namespace ${ns.data};

      /// <summary>No database selected: users live in memory and reset on restart.</summary>
      public class InMemoryUserStore
      {
          private readonly ConcurrentDictionary<string, User> _users = new();

          public List<User> All() => _users.Values.OrderByDescending(u => u.CreatedAt).ToList();

          public User? FindByEmail(string email) => _users.Values.FirstOrDefault(u => u.Email == email);

          public void Add(User user) => _users[user.Id] = user;
      }
      `
    );
  }

  cs(
    `${paths.data}/DatabaseInitializer.cs`,
    `
    ${ef ? "using Microsoft.EntityFrameworkCore;\n" : ""}${db === "mongodb" ? "using MongoDB.Driver;\n" : ""}${dataUsings}

    namespace ${ns.data};

    public static class DatabaseInitializer
    {
        /// <summary>Creates the schema on startup, retrying while the database container boots.</summary>
        public static async Task InitializeDatabaseAsync(this IServiceProvider services)
        {
            ${
              db === "none"
                ? "await Task.CompletedTask;"
                : `using var scope = services.CreateScope();
            var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Database");
            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    ${
                      ef
                        ? `// Starter approach. Switch to EF Core migrations (dotnet ef migrations add Init) for real schemas.
                    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreatedAsync();`
                        : `var users = scope.ServiceProvider.GetRequiredService<MongoDbContext>().Users;
                    await users.Indexes.CreateOneAsync(new CreateIndexModel<User>(
                        Builders<User>.IndexKeys.Ascending(u => u.Email), new CreateIndexOptions { Unique = true }));`
                    }
                    logger.LogInformation("Database ready");
                    return;
                }
                catch (Exception ex) when (attempt < 10)
                {
                    logger.LogWarning("Database not ready (attempt {Attempt}): {Message}", attempt, ex.Message);
                    await Task.Delay(TimeSpan.FromSeconds(3));
                }
            }`
            }
        }
    }
    `
  );

  // Registers the data layer in DI.
  const dataRegistration = (config = "builder.Configuration", services = "builder.Services") =>
    ef
      ? `${services}.AddDbContext<AppDbContext>(options => options.${useDb}(${config}.GetConnectionString("Default")));`
      : db === "mongodb"
        ? `${services}.AddSingleton<IMongoClient>(_ => new MongoClient(${config}.GetConnectionString("Default")));\n${services}.AddSingleton<MongoDbContext>();`
        : `${services}.AddSingleton<InMemoryUserStore>();`;
  const receiverType = ef ? "AppDbContext" : db === "mongodb" ? "MongoDbContext" : "InMemoryUserStore";
  const receiver = (name) => (db === "mongodb" ? `${name}.Users` : name);
  const asyncList = ef || db === "mongodb";

  // ── repository + service (layered / clean) ──────────────
  if (arch !== "vertical") {
    cs(
      paths.repoContract,
      `
      ${ns.entity !== ns.repoContract ? `using ${ns.entity};\n` : ""}
      namespace ${ns.repoContract};

      public interface IUserRepository
      {
          Task<List<User>> GetAllAsync(CancellationToken ct = default);
          Task<User?> GetByEmailAsync(string email, CancellationToken ct = default);
          Task AddAsync(User user, CancellationToken ct = default);
      }
      `
    );

    const repoUsings = [
      ef && "using Microsoft.EntityFrameworkCore;",
      db === "mongodb" && "using MongoDB.Driver;",
      `using ${ns.entity};`,
      ns.repoContract !== ns.repo && `using ${ns.repoContract};`,
      `using ${ns.data};`,
    ]
      .filter(Boolean)
      .join("\n");
    const r = receiver("store");
    cs(
      paths.repo,
      `
      ${repoUsings}

      namespace ${ns.repo};

      /// <summary>Data access only — no business rules here.</summary>
      public class UserRepository(${receiverType} store) : IUserRepository
      {
          public ${asyncList ? "async " : ""}Task<List<User>> GetAllAsync(CancellationToken ct = default) =>
              ${asyncList ? data.list(r) : `Task.FromResult(${data.list(r)})`};

          public ${asyncList ? "async " : ""}Task<User?> GetByEmailAsync(string email, CancellationToken ct = default) =>
              ${asyncList ? data.byEmail(r) : `Task.FromResult(${data.byEmail(r)})`};

          public ${asyncList ? "async " : ""}Task AddAsync(User user, CancellationToken ct = default)
          {
              ${data.add(r).replace(/\n\s*/g, "\n            ")}${asyncList ? "" : "\n            return Task.CompletedTask;"}
          }
      }
      `
    );

    cs(
      paths.serviceContract,
      `
      ${ns.dtos !== ns.service ? `using ${ns.dtos};\n` : ""}
      namespace ${ns.service};

      public interface IUserService
      {
          Task<List<UserResponse>> ListAsync(CancellationToken ct = default);
          Task<UserResponse> CreateAsync(CreateUserRequest request, CancellationToken ct = default);
      }
      `
    );

    const svcUsings = [
      `using ${ns.entity};`,
      ns.repoContract !== ns.service && `using ${ns.repoContract};`,
      ns.dtos !== ns.service && `using ${ns.dtos};`,
      ns.errors !== ns.service && `using ${ns.errors};`,
    ]
      .filter(Boolean)
      .join("\n");
    cs(
      paths.service,
      `
      ${svcUsings}

      namespace ${ns.service};

      /// <summary>Business rules live here; controllers stay thin and repositories stay dumb.</summary>
      public class UserService(IUserRepository users) : IUserService
      {
          public async Task<List<UserResponse>> ListAsync(CancellationToken ct = default) =>
              (await users.GetAllAsync(ct)).Select(UserResponse.From).ToList();

          public async Task<UserResponse> CreateAsync(CreateUserRequest request, CancellationToken ct = default)
          {
              var email = request.Email.Trim().ToLowerInvariant();
              if (await users.GetByEmailAsync(email, ct) is not null)
                  throw new AppException(StatusCodes.Status409Conflict, "A user with this email already exists");

              var user = new User { Name = request.Name.Trim(), Email = email };
              await users.AddAsync(user, ct);
              return UserResponse.From(user);
          }
      }
      `
    );

    cs(
      paths.controllers,
      `
      using Microsoft.AspNetCore.Mvc;
      using ${ns.service};
      ${ns.dtos !== ns.service ? `using ${ns.dtos};\n` : ""}
      namespace ${ns.controllers};

      /// <summary>Translates HTTP ⇄ service calls. Responses are wrapped as { "data": ... }.</summary>
      [ApiController]
      [Route("api/[controller]")]
      public class UsersController(IUserService users) : ControllerBase
      {
          [HttpGet]
          public async Task<IActionResult> List(CancellationToken ct) =>
              Ok(new { data = await users.ListAsync(ct) });

          [HttpPost]
          public async Task<IActionResult> Create(CreateUserRequest request, CancellationToken ct)
          {
              var user = await users.CreateAsync(request, ct);
              return StatusCode(StatusCodes.Status201Created, new { data = user });
          }
      }
      `
    );
  } else {
    // ── vertical slice: one file per use case + endpoint group ──
    const usings = [ef && "using Microsoft.EntityFrameworkCore;", db === "mongodb" && "using MongoDB.Driver;", `using ${ns.data};`, `using ${ns.errors};`]
      .filter(Boolean)
      .join("\n");
    const r = receiver("store");
    cs(
      `${apiDir}/Features/Users/ListUsers.cs`,
      `
      ${usings}

      namespace ${ns.entity};

      public static class ListUsers
      {
          public static async Task<IResult> Handle(${receiverType} store, CancellationToken ct)
          {
              ${asyncList ? "" : "await Task.CompletedTask;\n        "}var users = ${data.list(r)};
              return Results.Ok(new { data = users.Select(UserResponse.From) });
          }
      }
      `
    );
    cs(
      `${apiDir}/Features/Users/CreateUser.cs`,
      `
      using System.Net.Mail;
      ${usings}

      namespace ${ns.entity};

      public static class CreateUser
      {
          public static async Task<IResult> Handle(CreateUserRequest request, ${receiverType} store, CancellationToken ct)
          {
              if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length < 2)
                  throw new AppException(StatusCodes.Status400BadRequest, "Name must be at least 2 characters");
              if (!MailAddress.TryCreate(request.Email, out _))
                  throw new AppException(StatusCodes.Status400BadRequest, "A valid email is required");

              var email = request.Email.Trim().ToLowerInvariant();
              if (${data.byEmail(r)} is not null)
                  throw new AppException(StatusCodes.Status409Conflict, "A user with this email already exists");

              var user = new User { Name = request.Name.Trim(), Email = email };
              ${data.add(r).replace(/\n\s*/g, "\n        ")}${asyncList ? "" : "\n        await Task.CompletedTask;"}
              return Results.Created($"/api/users/{user.Id}", new { data = UserResponse.From(user) });
          }
      }
      `
    );
    cs(
      `${apiDir}/Features/Users/UserEndpoints.cs`,
      `
      namespace ${ns.entity};

      /// <summary>All HTTP endpoints of the Users slice.</summary>
      public static class UserEndpoints
      {
          public static IEndpointRouteBuilder MapUserEndpoints(this IEndpointRouteBuilder app)
          {
              var group = app.MapGroup("/api/users").WithTags("Users");
              group.MapGet("/", ListUsers.Handle);
              group.MapPost("/", CreateUser.Handle);
              return app;
          }
      }
      `
    );
  }

  const chat = ctx.ai ? writeChat({ cs, arch, N, apiDir, apiProject, ns }) : null;

  // ── Program.cs + DI ─────────────────────────────────────
  const cors = `builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
        policy.WithOrigins(builder.Configuration["ClientUrl"] ?? "http://localhost:${ctx.frontendPort}").AllowAnyHeader().AllowAnyMethod()));`;
  const invalidModel = `.ConfigureApiBehaviorOptions(options =>
        options.InvalidModelStateResponseFactory = context => new BadRequestObjectResult(new
        {
            error = new
            {
                message = "Validation failed",
                details = context.ModelState.Where(e => e.Value?.Errors.Count > 0)
                    .ToDictionary(e => e.Key, e => e.Value!.Errors.Select(x => x.ErrorMessage)),
            },
        }))`;

  if (arch === "clean") {
    cs(
      `src/${N}.Application/DependencyInjection.cs`,
      `
      using ${ns.service};

      namespace ${N}.Application;

      public static class DependencyInjection
      {
          public static IServiceCollection AddApplication(this IServiceCollection services)
          {
              services.AddScoped<IUserService, UserService>();
              return services;
          }
      }
      `
    );
    cs(
      `src/${N}.Infrastructure/DependencyInjection.cs`,
      `
      ${ef ? "using Microsoft.EntityFrameworkCore;\n" : ""}${db === "mongodb" ? "using MongoDB.Driver;\n" : ""}${chat ? `using ${chat.ns};\nusing ${chat.implNs};\n` : ""}using ${ns.repoContract};
      using ${ns.data};
      using ${ns.repo};

      namespace ${N}.Infrastructure;

      public static class DependencyInjection
      {
          public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
          {
              ${dataRegistration("configuration", "services").replace(/\n/g, "\n        ")}
              services.AddScoped<IUserRepository, UserRepository>();${
                chat
                  ? `
              // One Claude client for the app. Reads ANTHROPIC_API_KEY, or the profile saved by \`ant auth login\`.
              services.AddSingleton(_ => new Anthropic.AnthropicClient());
              services.AddScoped<IChatService, ClaudeChatService>();`
                  : ""
              }
              return services;
          }
      }
      `
    );
  }

  const programUsings =
    arch === "clean"
      ? ["using Microsoft.AspNetCore.Mvc;", `using ${N}.Application;`, `using ${N}.Infrastructure;`, `using ${ns.data};`, `using ${ns.middleware};`]
      : arch === "layered"
        ? [
            "using Microsoft.AspNetCore.Mvc;",
            ef && "using Microsoft.EntityFrameworkCore;",
            db === "mongodb" && "using MongoDB.Driver;",
            `using ${ns.data};`,
            `using ${ns.middleware};`,
            `using ${ns.repo};`,
            `using ${ns.service};`,
          ]
        : [
            ef && "using Microsoft.EntityFrameworkCore;",
            db === "mongodb" && "using MongoDB.Driver;",
            `using ${ns.data};`,
            `using ${ns.errors};`,
            chat && `using ${chat.ns};`,
            `using ${ns.entity};`,
          ];
  const claudeClient = `// One Claude client for the app. Reads ANTHROPIC_API_KEY, or the profile saved by \`ant auth login\`.
    builder.Services.AddSingleton(_ => new Anthropic.AnthropicClient());`;

  const services =
    arch === "clean"
      ? `builder.Services.AddControllers()${invalidModel};
    builder.Services.AddApplication();
    builder.Services.AddInfrastructure(builder.Configuration);`
      : arch === "layered"
        ? `builder.Services.AddControllers()${invalidModel};
    ${dataRegistration()}
    builder.Services.AddScoped<IUserRepository, UserRepository>();
    builder.Services.AddScoped<IUserService, UserService>();${
      chat
        ? `
    ${claudeClient}
    builder.Services.AddScoped<IChatService, ChatService>();`
        : ""
    }`
        : `${dataRegistration()}${chat ? `\n    ${claudeClient}` : ""}`;

  cs(
    `${apiDir}/Program.cs`,
    `
    ${programUsings.filter(Boolean).join("\n")}

    var builder = WebApplication.CreateBuilder(args);

    ${services}
    builder.Services.AddOpenApi();
    builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
    builder.Services.AddProblemDetails();
    ${cors}

    var app = builder.Build();

    app.UseExceptionHandler();
    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi(); // OpenAPI document at /openapi/v1.json
    }
    app.UseCors();

    app.MapGet("/api/health", () => Results.Ok(new { data = new { status = "ok" } }));
    ${arch === "vertical" ? `app.MapUserEndpoints();${chat ? "\n    app.MapChatEndpoints();" : ""}` : "app.MapControllers();"}

    await app.Services.InitializeDatabaseAsync();
    app.Run();
    `
  );

  // ── projects & solution ─────────────────────────────────
  const openApi = [["Microsoft.AspNetCore.OpenApi", `${major}.*`]];
  const aiPackages = chat ? [NUGET.anthropic] : [];
  if (arch === "clean") {
    cs(`src/${N}.Domain/${N}.Domain.csproj`, csproj({}));
    cs(`src/${N}.Application/${N}.Application.csproj`, csproj({ refs: [`${N}.Domain`], frameworkRef: true }));
    cs(`src/${N}.Infrastructure/${N}.Infrastructure.csproj`, csproj({ refs: [`${N}.Application`, `${N}.Domain`], packages: [...dbPackages, ...aiPackages], frameworkRef: true }));
    cs(`${apiDir}/${apiProject}.csproj`, csproj({ sdk: "Microsoft.NET.Sdk.Web", packages: openApi, refs: [`${N}.Application`, `${N}.Infrastructure`] }));
    projects.push(`${N}.Domain`, `${N}.Application`, `${N}.Infrastructure`, apiProject);
  } else {
    cs(`${apiDir}/${apiProject}.csproj`, csproj({ sdk: "Microsoft.NET.Sdk.Web", packages: [...openApi, ...dbPackages, ...aiPackages] }));
    projects.push(apiProject);
  }

  cs(`${N}.sln`, solution(projects));

  const connection = db === "none" ? null : DOTNET_CONNECTION[db](ctx.dbName);
  cs(
    `${apiDir}/appsettings.json`,
    JSON.stringify(
      {
        Logging: { LogLevel: { Default: "Information", "Microsoft.AspNetCore": "Warning" } },
        AllowedHosts: "*",
        ClientUrl: `http://localhost:${ctx.frontendPort}`,
        ...(connection && { ConnectionStrings: { Default: connection } }),
        ...(db === "mongodb" && { Database: { Name: ctx.dbName } }),
      },
      null,
      2
    ) + "\n"
  );
  cs(`${apiDir}/appsettings.Development.json`, JSON.stringify({ Logging: { LogLevel: { Default: "Information", "Microsoft.AspNetCore": "Warning" } } }, null, 2) + "\n");
  cs(
    `${apiDir}/Properties/launchSettings.json`,
    JSON.stringify(
      {
        $schema: "https://json.schemastore.org/launchsettings.json",
        profiles: {
          http: {
            commandName: "Project",
            dotnetRunMessages: true,
            launchBrowser: false,
            applicationUrl: `http://localhost:${ctx.apiPort}`,
            environmentVariables: { ASPNETCORE_ENVIRONMENT: "Development" },
          },
        },
      },
      null,
      2
    ) + "\n"
  );
  cs(
    `${apiDir}/${apiProject}.http`,
    `
    @Api = http://localhost:${ctx.apiPort}

    GET {{Api}}/api/health

    ###

    GET {{Api}}/api/users

    ###

    POST {{Api}}/api/users
    Content-Type: application/json

    { "name": "Ada Lovelace", "email": "ada@example.com" }
    ${
      chat
        ? `
    ###

    POST {{Api}}/api/chat
    Content-Type: application/json

    { "messages": [{ "role": "user", "content": "Say hi in five words" }] }`
        : ""
    }
    `
  );

  return {
    N,
    apiProject,
    apiDir,
    projects,
    chatFile: chat?.file ?? null,
    flowFiles:
      arch === "vertical"
        ? [
            ["Endpoints", `${apiDir}/Features/Users/UserEndpoints.cs`],
            ["Handler", `${apiDir}/Features/Users/CreateUser.cs`],
            ["Data", `${paths.data}/${ef ? "AppDbContext" : db === "mongodb" ? "MongoDbContext" : "InMemoryUserStore"}.cs`],
          ]
        : [
            ["Controller", paths.controllers],
            ["Service", paths.service],
            ["Repository", paths.repo],
            ["Data", `${paths.data}/${ef ? "AppDbContext" : db === "mongodb" ? "MongoDbContext" : "InMemoryUserStore"}.cs`],
          ],
    folders:
      arch === "clean"
        ? [
            [`src/${N}.Domain/`, "Entities and repository interfaces. Depends on nothing."],
            [`src/${N}.Application/`, "Use cases (`UserService`), DTOs, application errors. Depends on Domain."],
            [`src/${N}.Infrastructure/`, `EF Core / MongoDB / in-memory persistence and repository implementations${ctx.ai ? "; `Ai/ClaudeChatService` calls Claude" : ""}.`],
            [`${apiDir}/`, "ASP.NET Core host: controllers, middleware, `Program.cs` (composition root)."],
          ]
        : arch === "layered"
          ? [
              [`${apiDir}/Controllers/`, "HTTP endpoints — thin, call services."],
              [`${apiDir}/Services/`, ctx.ai ? "Business rules; `ChatService` calls Claude." : "Business rules."],
              [`${apiDir}/Repositories/`, "Data access behind `IUserRepository`."],
              [`${apiDir}/Data/`, "DbContext / database client and startup initialisation."],
              [`${apiDir}/Models/`, "Entities."],
              [`${apiDir}/DTOs/`, "Request/response contracts with validation attributes."],
              [`${apiDir}/Middleware/`, "Global exception handler → `{ error: { message } }`."],
              [`${apiDir}/Exceptions/`, "`AppException` (carries an HTTP status)."],
            ]
          : [
              [`${apiDir}/Features/Users/`, "The Users slice: entity, DTOs, one handler per use case, endpoint mapping."],
              ...(ctx.ai ? [[`${apiDir}/Features/Chat/`, "The Chat slice: `POST /api/chat` → `SendChatMessage` → Claude API."]] : []),
              [`${apiDir}/Common/Data/`, "Shared persistence (DbContext / client) and initialisation."],
              [`${apiDir}/Common/Errors/`, "`AppException` + global exception handler."],
            ],
  };
}

function solution(projects) {
  const CSHARP = "FAE04EC0-301F-11D3-BF4B-00C04F79EFBC";
  const FOLDER = "2150E333-8FDC-42A3-9474-1A3956D46DE8";
  const srcId = randomUUID().toUpperCase();
  const ids = projects.map(() => randomUUID().toUpperCase());
  const lines = [
    "",
    "Microsoft Visual Studio Solution File, Format Version 12.00",
    "# Visual Studio Version 17",
    "VisualStudioVersion = 17.0.31903.59",
    "MinimumVisualStudioVersion = 10.0.40219.1",
    `Project("{${FOLDER}}") = "src", "src", "{${srcId}}"`,
    "EndProject",
    ...projects.flatMap((p, i) => [`Project("{${CSHARP}}") = "${p}", "src\\${p}\\${p}.csproj", "{${ids[i]}}"`, "EndProject"]),
    "Global",
    "\tGlobalSection(SolutionConfigurationPlatforms) = preSolution",
    "\t\tDebug|Any CPU = Debug|Any CPU",
    "\t\tRelease|Any CPU = Release|Any CPU",
    "\tEndGlobalSection",
    "\tGlobalSection(ProjectConfigurationPlatforms) = postSolution",
    ...ids.flatMap((id) => [
      `\t\t{${id}}.Debug|Any CPU.ActiveCfg = Debug|Any CPU`,
      `\t\t{${id}}.Debug|Any CPU.Build.0 = Debug|Any CPU`,
      `\t\t{${id}}.Release|Any CPU.ActiveCfg = Release|Any CPU`,
      `\t\t{${id}}.Release|Any CPU.Build.0 = Release|Any CPU`,
    ]),
    "\tEndGlobalSection",
    "\tGlobalSection(NestedProjects) = preSolution",
    ...ids.map((id) => `\t\t{${id}} = {${srcId}}`),
    "\tEndGlobalSection",
    "EndGlobal",
    "",
  ];
  return lines.join("\r\n");
}

// The AI chat feature: POST /api/chat → validate → Claude. Same contract as the other backends.
function writeChat({ cs, arch, N, apiDir, apiProject, ns }) {
  const loc =
    arch === "clean"
      ? {
          ns: `${N}.Application.Chat`,
          implNs: `${N}.Infrastructure.Ai`,
          dtos: `src/${N}.Application/Chat/ChatDtos.cs`,
          contract: `src/${N}.Application/Chat/IChatService.cs`,
          impl: `src/${N}.Infrastructure/Ai/ClaudeChatService.cs`,
          implClass: "ClaudeChatService",
        }
      : arch === "layered"
        ? {
            ns: ns.service,
            dtosNs: ns.dtos,
            implNs: ns.service,
            dtos: `${apiDir}/DTOs/ChatDtos.cs`,
            contract: `${apiDir}/Services/IChatService.cs`,
            impl: `${apiDir}/Services/ChatService.cs`,
            implClass: "ChatService",
          }
        : { ns: `${apiProject}.Features.Chat`, dtos: `${apiDir}/Features/Chat/ChatDtos.cs`, impl: `${apiDir}/Features/Chat/SendChatMessage.cs` };
  const dtosNs = loc.dtosNs ?? loc.ns;
  const vertical = arch === "vertical";

  // Shared request code. \`pad\` is the template column of the method body it is placed in.
  const callClaude = (pad) =>
    `
    BetaMessage response;
    try
    {
        response = await client.Beta.Messages.Create(new MessageCreateParams
        {
            Model = configuration["ANTHROPIC_MODEL"] ?? "${CLAUDE_MODEL}",
            MaxTokens = 16000,
            // Chat replies rarely need deep reasoning; raise effort for harder tasks.
            OutputConfig = new BetaOutputConfig { Effort = Effort.Low },
            // If a safety classifier declines, a fallback model answers within the same call.
            Betas = ["server-side-fallback-2026-07-01"],
            Fallbacks = new Default(),
            System = SystemPrompt,
            Messages = messages.Select(m => m.Role == "assistant"
                ? (BetaMessageParam)new BetaAssistantMessageParam { Content = m.Content }
                : new BetaUserMessageParam { Content = m.Content }).ToList(),
        }, ct);
    }
    catch (AnthropicUnauthorizedException)
    {
        throw new AppException(StatusCodes.Status503ServiceUnavailable,
            "Claude credentials are missing or invalid. Run \`ant auth login\` or set ANTHROPIC_API_KEY, then restart the API.");
    }
    catch (AnthropicRateLimitException)
    {
        throw new AppException(StatusCodes.Status429TooManyRequests, "Claude is rate limited. Try again in a moment.");
    }
    catch (AnthropicBadRequestException ex)
    {
        throw new AppException(StatusCodes.Status400BadRequest, ex.Message);
    }
    catch (AnthropicIOException)
    {
        throw new AppException(StatusCodes.Status502BadGateway, "Could not reach the Claude API.");
    }
    catch (AnthropicServiceException ex)
    {
        throw new AppException(StatusCodes.Status502BadGateway, $"Claude API error: {ex.Message}");
    }

    if (response.StopReason == BetaStopReason.Refusal)
        throw new AppException(StatusCodes.Status422UnprocessableEntity, "Claude declined to answer this request.");
    var reply = string.Concat(response.Content.Select(block => block.TryPickText(out var text) ? text.Text : ""));`
      .replace(/^\n/, "")
      .split("\n")
      .map((line) => line.replace(/^ {4}/, ""))
      .map((line, i) => (i === 0 || !line ? line : " ".repeat(pad) + line))
      .join("\n");

  const systemPrompt = (pad) => `private const string SystemPrompt =
${" ".repeat(pad)}"You are a helpful assistant inside this app. Answer clearly and briefly. Use plain text unless the user asks for code.";`;
  const anthropicUsings = ["using Anthropic;", "using Anthropic.Exceptions;", "using Anthropic.Models.Beta.Messages;"];

  if (vertical) {
    cs(
      loc.dtos,
      `
      namespace ${loc.ns};

      public record ChatMessageDto(string Role, string Content);

      /// <summary>The client sends the whole conversation each turn; the API itself is stateless.</summary>
      public record ChatRequest(List<ChatMessageDto>? Messages);

      public record ChatReply(string Reply, string Model);
      `
    );
    cs(
      loc.impl,
      `
      ${anthropicUsings.join("\n")}
      using ${ns.errors};

      namespace ${loc.ns};

      /// <summary>Sends the conversation to Claude. The API key stays on the server; clients only see /api/chat.</summary>
      public static class SendChatMessage
      {
          ${systemPrompt(14)}

          public static async Task<IResult> Handle(ChatRequest request, AnthropicClient client, IConfiguration configuration, CancellationToken ct)
          {
              var messages = request.Messages ?? [];
              if (messages.Count is 0 or > 50)
                  throw new AppException(StatusCodes.Status400BadRequest, "Send between 1 and 50 messages");
              if (messages.Any(m => m.Role is not ("user" or "assistant")))
                  throw new AppException(StatusCodes.Status400BadRequest, "Role must be \\"user\\" or \\"assistant\\"");
              if (messages.Any(m => string.IsNullOrWhiteSpace(m.Content) || m.Content.Length > 8000))
                  throw new AppException(StatusCodes.Status400BadRequest, "Messages must be 1 to 8000 characters");
              if (messages[^1].Role != "user")
                  throw new AppException(StatusCodes.Status400BadRequest, "The last message must come from the user");

              ${callClaude(14)}
              return Results.Ok(new { data = new ChatReply(reply, response.Model) });
          }
      }
      `
    );
    cs(
      `${apiDir}/Features/Chat/ChatEndpoints.cs`,
      `
      namespace ${loc.ns};

      /// <summary>All HTTP endpoints of the Chat slice.</summary>
      public static class ChatEndpoints
      {
          public static IEndpointRouteBuilder MapChatEndpoints(this IEndpointRouteBuilder app)
          {
              app.MapGroup("/api/chat").WithTags("Chat").MapPost("/", SendChatMessage.Handle);
              return app;
          }
      }
      `
    );
    return { ns: loc.ns, file: loc.impl };
  }

  cs(
    loc.dtos,
    `
    using System.ComponentModel.DataAnnotations;

    namespace ${dtosNs};

    public record ChatMessageDto(
        [Required, RegularExpression("^(user|assistant)$", ErrorMessage = "Role must be \\"user\\" or \\"assistant\\"")] string Role,
        [Required, StringLength(8000)] string Content);

    /// <summary>The client sends the whole conversation each turn; the API itself is stateless.</summary>
    public record ChatRequest([Required, MinLength(1), MaxLength(50)] List<ChatMessageDto> Messages) : IValidatableObject
    {
        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (Messages is { Count: > 0 } && Messages[^1].Role != "user")
                yield return new ValidationResult("The last message must come from the user", [nameof(Messages)]);
        }
    }

    public record ChatReply(string Reply, string Model);
    `
  );
  cs(
    loc.contract,
    `
    ${dtosNs !== loc.ns ? `using ${dtosNs};\n` : ""}
    namespace ${loc.ns};

    public interface IChatService
    {
        Task<ChatReply> ReplyAsync(IReadOnlyList<ChatMessageDto> messages, CancellationToken ct = default);
    }
    `
  );
  cs(
    loc.impl,
    `
    ${[...anthropicUsings, `using ${ns.errors};`, loc.ns !== loc.implNs && `using ${loc.ns};`, dtosNs !== loc.implNs && dtosNs !== loc.ns && `using ${dtosNs};`].filter(Boolean).join("\n")}

    namespace ${loc.implNs};

    /// <summary>Sends the conversation to Claude. The API key stays on the server; clients only see /api/chat.</summary>
    public class ${loc.implClass}(AnthropicClient client, IConfiguration configuration) : IChatService
    {
        ${systemPrompt(12)}

        public async Task<ChatReply> ReplyAsync(IReadOnlyList<ChatMessageDto> messages, CancellationToken ct = default)
        {
            ${callClaude(12)}
            return new ChatReply(reply, response.Model);
        }
    }
    `
  );
  cs(
    `${apiDir}/Controllers/ChatController.cs`,
    `
    using Microsoft.AspNetCore.Mvc;
    using ${loc.ns};
    ${dtosNs !== loc.ns ? `using ${dtosNs};\n` : ""}
    namespace ${ns.controllers};

    /// <summary>POST /api/chat: returns Claude's reply as { "data": { "reply", "model" } }.</summary>
    [ApiController]
    [Route("api/[controller]")]
    public class ChatController(IChatService chat) : ControllerBase
    {
        [HttpPost]
        public async Task<IActionResult> Send(ChatRequest request, CancellationToken ct) =>
            Ok(new { data = await chat.ReplyAsync(request.Messages, ct) });
    }
    `
  );
  return { ns: loc.ns, implNs: loc.implNs, file: loc.impl };
}
