using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class update_coachintegrationlog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_CoachInteractionLogs",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "LogId",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "TeamLevel",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "Timestamp",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "WasEscalated",
                table: "CoachInteractionLogs");

            migrationBuilder.RenameColumn(
                name: "SessionId",
                table: "CoachInteractionLogs",
                newName: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_CoachInteractionLogs",
                table: "CoachInteractionLogs",
                column: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_CoachInteractionLogs",
                table: "CoachInteractionLogs");

            migrationBuilder.RenameColumn(
                name: "Id",
                table: "CoachInteractionLogs",
                newName: "SessionId");

            migrationBuilder.AddColumn<int>(
                name: "LogId",
                table: "CoachInteractionLogs",
                type: "integer",
                nullable: false,
                defaultValue: 0)
                .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            migrationBuilder.AddColumn<string>(
                name: "TeamLevel",
                table: "CoachInteractionLogs",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "Timestamp",
                table: "CoachInteractionLogs",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<bool>(
                name: "WasEscalated",
                table: "CoachInteractionLogs",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddPrimaryKey(
                name: "PK_CoachInteractionLogs",
                table: "CoachInteractionLogs",
                column: "LogId");
        }
    }
}
